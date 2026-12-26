import { ORDER_STATUS, PAYMENT_STATUS, type OrderStatus, type PaymentStatus } from "./order-status.ts";
import { formatPrice, fullAddress, phoneKey } from "./pricing.ts";
/** E-mail « nouvelle commande ». Tableaux et styles en ligne seulement : Gmail retire les feuilles de style placées dans le corps d'un message. */
export type MailItem = { name: string; variant_name: string | null; quantity: number; unit_price: number; media_id: string | null };
export type MailOrder = {
  id: number; created_at: Date | string; status: string; payment_status: string; payment: string; customer_name: string; phone: string; address: string; district?: string; city?: string; comment: string;
  subtotal: number; discount: number; shipping: number; shipping_pending: boolean; total: number; zone_name: string; promotion_label: string | null; promo_code: string | null; items: MailItem[];
};
export type MailShop = { name: string; logo: string | null; phone: string; email: string; address: string; url: string };
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"'`{}]/g, (c) => `&#${c.charCodeAt(0)};`);
const F = (n: number) => esc(formatPrice(n).replace(/\u202f/g, "\u00a0"));
const SANS = "font-family:Helvetica,Arial,sans-serif", OR = "#8f6b1e", NOIR = "#0a0a0a", GRIS = "#6b665c", TRAIT = "#dcd7cb";
const T = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
/** Grille unique : la première colonne (libellés, photos) fait 110 px partout, donc valeurs et noms de produits tombent sur la même ligne verticale. */
const COL = 110, PHOTO = 98, BORD = 14;
const quand = (d: Date | string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { ...o, timeZone: "Africa/Dakar" }).format(new Date(d));
const bloc = (t: string, corps: string) => `<tr><td style="padding-top:20px"><table ${T} width="100%" style="border:1px solid ${NOIR}"><tr><td bgcolor="${NOIR}" style="padding:10px ${BORD}px;background:${NOIR};${SANS};font-size:15px;line-height:20px;font-weight:bold;color:#ffffff">${t}</td></tr>${corps}</table></td></tr>`;
const dans = (h: string, haut = 6, bas = 6) => `<tr><td style="padding:${haut}px ${BORD}px ${bas}px"><table ${T} width="100%">${h}</table></td></tr>`;
/** Libellé à gauche, montant aligné sur le bord droit. */
const montant = (l: string, v: string, o: { fort?: boolean; trait?: boolean; y?: number } = {}) => { const c = `padding-top:${o.y ?? 9}px;padding-bottom:${o.y ?? 9}px;${o.trait ? `border-top:1px solid ${TRAIT};` : ""}${SANS};line-height:20px`; return `<tr><td valign="baseline" style="${c};vertical-align:baseline;font-size:14px;color:${o.fort ? NOIR : GRIS}${o.fort ? ";font-weight:bold" : ""}">${l}</td><td valign="baseline" align="right" style="${c};vertical-align:baseline;white-space:nowrap;padding-left:8px;font-size:15px;color:${NOIR}${o.fort ? ";font-weight:bold" : ""}">${v}</td></tr>`; };

/** Sans caractère que le modèle EmailJS transformerait en code HTML dans l'objet. */
export const mailSubject = (o: Pick<MailOrder, "id">, again = false) => `Glam Inside — Nouvelle commande #${o.id}${again ? " (renvoi)" : ""}`;
export function mailBody(o: MailOrder, s: MailShop) {
  const k = phoneKey(o.phone), wa = k.length === 9 ? `221${k}` : k;
  const bouton = (href: string, t: string) => `<a href="${esc(href)}" style="display:block;padding:12px 0;border:1px solid ${NOIR};${SANS};font-size:15px;line-height:20px;font-weight:bold;text-align:center;text-decoration:none;color:${NOIR}">${t}</a>`;
  const n = o.items.reduce((a, l) => a + l.quantity, 0), src = (l: MailItem) => (l.media_id ? `${s.url}/courriel/${l.media_id}/photo.jpg` : `${s.url}/brand/mark.png`), nb = (x: string) => x.replace(/ /g, "&nbsp;");
  const fiche = (l: string, v: string, fort = false) => `<tr><td width="${COL}" valign="baseline" style="vertical-align:baseline;width:${COL}px;padding:6px 0;${SANS};font-size:13px;line-height:21px;color:${GRIS}">${nb(l)}</td><td valign="baseline" style="vertical-align:baseline;padding:6px 0;${SANS};font-size:15px;line-height:21px;color:${NOIR}${fort ? ";font-weight:bold" : ""}">${v}</td></tr>`;
  const grand = (l: MailItem, i: number) => { const c = `padding:14px 0;${i ? `border-top:1px solid ${TRAIT};` : ""}`; return `<tr><td width="${COL}" valign="top" style="width:${COL}px;${c}"><img src="${src(l)}" width="${PHOTO}" height="${PHOTO}" alt="${esc(l.name)}" style="display:block;width:${PHOTO}px;height:${PHOTO}px;border:0"></td><td valign="top" style="${c}"><div style="${SANS};font-size:15px;line-height:20px;font-weight:bold;color:${NOIR}">${esc(l.name)}</div>${l.variant_name ? `<div style="${SANS};font-size:14px;line-height:20px;color:${OR}">${esc(l.variant_name)}</div>` : ""}<table ${T} width="100%" style="margin-top:6px">${montant("Quantité", String(l.quantity), { y: 3 })}${montant(nb("Prix unitaire"), F(l.unit_price), { y: 3 })}${montant("Sous-total", F(l.unit_price * l.quantity), { fort: true, y: 3 })}</table></td></tr>`; };
  // Très longue commande : au-delà de seize lignes, une présentation resserrée garde l'e-mail entier (EmailJS limite un envoi à 50 Ko), toujours avec la photo de chaque article.
  const petit = (l: MailItem) => `<tr><td width="${COL}" style="padding:7px 0;border-top:1px solid ${TRAIT}"><img src="${src(l)}" width="58" height="58" alt=""></td><td style="border-top:1px solid ${TRAIT};${SANS};font-size:14px;line-height:20px">${esc(l.name)}${l.variant_name ? ` · ${esc(l.variant_name)}` : ""}<br>${l.quantity} × ${F(l.unit_price)}<br><b>${F(l.unit_price * l.quantity)}</b></td></tr>`;
  const big = o.items.length <= 16 ? 16 : 6, paie = esc(o.payment.replace(/^Paiement à/, "À")), etat = o.payment_status === "unpaid" ? "" : `, ${esc((PAYMENT_STATUS[o.payment_status as PaymentStatus] ?? o.payment_status).toLowerCase())}`;
  const droite = `${SANS};line-height:21px;font-size:14px;color:${GRIS}`, total = o.shipping_pending ? "Total hors livraison" : "Total à payer";
  return `<div style="display:none;max-height:0;overflow:hidden">${esc(o.customer_name)} · ${F(o.total)} · ${n} article${n > 1 ? "s" : ""} · ${esc(fullAddress(o))}</div>
<table ${T} width="100%" bgcolor="#ffffff" style="background:#ffffff"><tr><td align="center" style="padding:20px 10px 28px">
<table ${T} width="100%" style="max-width:600px;text-align:left">
<tr><td><table ${T} width="100%"><tr><td valign="top" style="${droite}"><img src="${s.logo ? `${s.url}/courriel/${s.logo}/monogramme.png` : `${s.url}/brand/mark.png`}" width="66" alt="${esc(s.name)}" style="display:block;width:66px;height:auto;border:0;margin-bottom:12px">Glam&nbsp;Inside<br>${nb(esc(s.phone.replace(/^\+221\s*/, "")))}</td>
<td valign="top" align="right" style="${droite}"><div style="font-size:23px;line-height:29px;font-weight:bold;color:${NOIR}">${nb("Nouvelle commande")}</div><div style="font-size:20px;line-height:28px;font-weight:bold;color:${OR}">#${o.id}</div>${esc(quand(o.created_at, { day: "numeric", month: "long", year: "numeric" }))}<br>${esc(quand(o.created_at, { hour: "2-digit", minute: "2-digit" }))} · ${esc(ORDER_STATUS[o.status as OrderStatus] ?? o.status)}</td></tr></table></td></tr>
${bloc("Client et livraison", dans(`${fiche("Nom et prénom", esc(o.customer_name), true)}${fiche("Téléphone", `<a href="tel:${esc(o.phone.replace(/[^+\d]/g, ""))}" style="color:${NOIR};text-decoration:none">${esc(o.phone)}</a>`, true)}${fiche("Adresse", esc(fullAddress(o)))}${fiche("Zone de livraison", esc(o.zone_name))}${o.comment ? fiche("Commentaire", esc(o.comment).replace(/\n/g, "<br>")) : ""}`, 8, 8))}
${bloc(o.items.length > 1 ? "Produits commandés" : "Produit commandé", dans(o.items.slice(0, big).map(grand).join("\n") + o.items.slice(big).map(petit).join(""), 0, 0))}
${bloc("Montants", `${dans(`${montant(`Sous-total des produits (${n})`, F(o.subtotal))}${montant(o.promo_code ? `Réduction, code ${esc(o.promo_code)}` : o.promotion_label ? `Réduction, ${esc(o.promotion_label)}` : "Réduction", o.discount ? `−${F(o.discount)}` : "Aucune", { trait: true })}${montant("Frais de livraison", o.shipping_pending ? "À convenir" : o.shipping ? F(o.shipping) : "Offerts", { trait: true })}${montant("Paiement", paie + etat, { trait: true })}`, 4, 4)}
<tr><td style="padding:0 ${BORD}px"><table ${T} width="100%" style="border-top:2px solid ${NOIR}"><tr><td valign="baseline" style="padding:15px 0;vertical-align:baseline;${SANS};font-size:16px;line-height:28px;font-weight:bold;color:${NOIR}">${total}</td><td valign="baseline" align="right" style="padding:15px 0 15px 8px;vertical-align:baseline;white-space:nowrap;${SANS};font-size:23px;line-height:28px;font-weight:bold;color:${NOIR}">${F(o.total)}</td></tr></table></td></tr>`)}
<tr><td style="padding-top:20px"><table ${T} width="100%"><tr><td width="50%" style="width:50%;padding-right:6px">${bouton(`https://wa.me/${wa}`, "WhatsApp")}</td><td width="50%" style="width:50%;padding-left:6px">${bouton(`tel:${o.phone.replace(/[^+\d]/g, "")}`, "Appeler")}</td></tr></table></td></tr>
</table></td></tr></table>`;
}
