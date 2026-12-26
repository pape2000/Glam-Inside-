import "server-only";
import { relire, sql } from "./db";
import { mailBody, mailSubject, type MailItem, type MailOrder } from "./order-email";
import { PROVIDERS } from "./payments";
import { readSettings, siteUrl } from "./settings";

/**
 * Envoi de l'e-mail « nouvelle commande » par EmailJS, depuis le serveur seulement.
 * La file (order_emails) est remplie dans la transaction de la commande. Ici, on ne fait que lire la commande : un échec d'e-mail ne la modifie jamais.
 */
const env = () => ({ service: process.env.EMAILJS_SERVICE_ID, template: process.env.EMAILJS_TEMPLATE_ID, key: process.env.EMAILJS_PUBLIC_KEY, secret: process.env.EMAILJS_PRIVATE_KEY, url: process.env.EMAILJS_ENDPOINT || "https://api.emailjs.com/api/v1.0/email/send" });
export const mailReady = () => { const e = env(); return !!(e.service && e.template && e.key); };
export const MAX = 7, WAIT = [5, 600, 3600, 21600, 86400, 86400, 86400]; // secondes avant l'essai suivant
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Message court et sans donnée personnelle : ni adresse, ni téléphone. */
const propre = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/\S+@\S+/g, "[adresse]").replace(/\+?\d[\d\s().-]{6,}\d/g, "[numéro]").replace(/\s+/g, " ").trim().slice(0, 200);

async function compose(id: number, again: boolean) {
  const [o] = await relire(() => sql`select o.*, p.code promo_code from orders o left join promotions p on p.id = o.promotion_id where o.id = ${id}`);
  // La photo est celle de la fiche au moment de l'achat, gardée avec la ligne de commande ; à défaut, la photo actuelle de la même fiche.
  const items = await relire(() => sql<MailItem[]>`select i.name, i.variant_name, i.quantity, i.unit_price, coalesce(i.media_id, (select media_id from product_images where product_id = i.product_id order by position limit 1)) media_id from order_items i where i.order_id = ${id} order by i.id`);
  const { brand, contact } = await relire(readSettings), code = o.promo_code && o.promotion_label === o.promo_code ? o.promo_code : null;
  const order = { ...o, promo_code: code, payment: PROVIDERS.find((p) => p.id === o.payment_method)?.label ?? o.payment_method, items } as unknown as MailOrder;
  return { subject: mailSubject(order, again), email_body: mailBody(order, { name: brand.name, logo: brand.logo, phone: contact.phone, email: contact.email, address: contact.address, url: siteUrl() }) };
}
type Outcome = "sent" | "retry" | "failed" | "idle";
/** Un seul essai. La réservation est atomique : deux processus ne peuvent pas prendre la même commande. */
async function attempt(id: number): Promise<Outcome> {
  if (!mailReady()) return "idle";
  const [j] = await sql`with old as (select order_id, status from order_emails where order_id = ${id} for update)
    update order_emails e set status = 'sending', attempts = e.attempts + 1, claimed_at = now(), doubt = e.doubt or old.status = 'sending' from old
    where e.order_id = old.order_id and e.attempts < ${MAX} and ((e.status in ('pending','failed') and e.next_at <= now()) or (e.status = 'sending' and e.claimed_at < now() - interval '5 minutes')) returning e.attempts, e.doubt`;
  if (!j) return "idle";
  let error = "", doubt = false, soon = false;
  try {
    const e = env(), template_params = await compose(id, j.doubt);
    try {
      const r = await fetch(e.url, { method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(25000), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ service_id: e.service, template_id: e.template, user_id: e.key, ...(e.secret ? { accessToken: e.secret } : {}), template_params }) });
      if (r.ok) { await relire(() => sql`update order_emails set status = 'sent', sent_at = now(), error = '' where order_id = ${id}`); return "sent"; }
      error = `EmailJS ${r.status} : ${propre(await r.text().catch(() => ""))}`; soon = r.status === 429 || r.status >= 500;
    } catch (x) {
      // Sans réponse, l'e-mail est peut-être parti : le prochain sera annoncé comme « Renvoi ».
      if ((x as Error).name === "TimeoutError") { error = "EmailJS n'a pas répondu à temps"; doubt = true; } else { error = "Connexion à EmailJS impossible"; soon = true; }
    }
  } catch (x) { error = `Préparation impossible (${propre(String((x as { code?: string }).code ?? (x as Error).name))})`; }
  console.error(`[courriel] commande ${id}, essai ${j.attempts} : ${error}`);
  await relire(() => sql`update order_emails set status = 'failed', error = ${error.slice(0, 240)}, doubt = doubt or ${doubt}, next_at = now() + make_interval(secs => ${WAIT[Math.min(j.attempts, WAIT.length) - 1]}) where order_id = ${id} and status = 'sending'`);
  return soon ? "retry" : "failed";
}
/** Après la réponse au client : un essai, puis un second quelques secondes plus tard si la panne semble passagère. */
export async function notifyOrder(id: number) {
  try { if ((await attempt(id)) === "retry") { await pause(5500); await attempt(id); } } catch (e) { console.error("[courriel]", id, (e as { code?: string }).code ?? (e as Error).name); }
}
let last = 0;
/** Reprend les envois en attente. Appelé après une visite, une commande, l'ouverture du gestionnaire et chaque nuit : au plus une fois par cinq minutes et par serveur. */
export async function sweepMails(force = false) {
  if (!mailReady() || (!force && Date.now() - last < 300_000)) return; last = Date.now();
  try {
    const due = await sql`select order_id from order_emails where attempts < ${MAX} and created_at > now() - interval '7 days' and ((status in ('pending','failed') and next_at <= now()) or (status = 'sending' and claimed_at < now() - interval '5 minutes')) order by next_at limit 5`;
    for (const d of due) { await attempt(d.order_id); await pause(1200); } // EmailJS : une requête par seconde
  } catch (e) { console.error("[courriel] reprise", (e as { code?: string }).code ?? (e as Error).name); }
}
/** Renvoi demandé par le propriétaire. */
export async function resendOrder(id: number): Promise<{ ok: boolean; error: string }> {
  if (!mailReady()) return { ok: false, error: "L'envoi d'e-mails n'est pas encore configuré." };
  const r = await sql`insert into order_emails (order_id) select id from orders where id = ${id}
    on conflict (order_id) do update set status = 'pending', attempts = 0, next_at = now(), doubt = order_emails.doubt or order_emails.sent_at is not null where order_emails.status <> 'sending' or order_emails.claimed_at < now() - interval '5 minutes' returning 1`;
  if (!r.length) return { ok: false, error: "Un envoi est déjà en cours." };
  const ok = (await attempt(id)) === "sent", [m] = await sql`select error from order_emails where order_id = ${id}`;
  return { ok, error: m?.error || "L'envoi n'a pas abouti." };
}
