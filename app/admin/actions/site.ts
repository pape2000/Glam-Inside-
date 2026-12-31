"use server";
import { BORNES, cleanPresence, contraste, pretendReel } from "@/lib/presence";
import { cleanBoutique3D } from "@/lib/boutique-3d";
import { act, bool, int, str, type Result } from "@/lib/action";
import { changeCode, logActivity, logSecurity } from "@/lib/auth";
import { sauvegarder } from "@/lib/backup";
import { ShopError } from "@/lib/cart";
import { sql } from "@/lib/db";
import { cleanMotion } from "@/lib/motion";
import { cleanContent, sectionType, STYLE_FIELDS, typo } from "@/lib/section-types";
import { NETWORKS, socialUrl } from "@/lib/social";

const UUID = /^[0-9a-f-]{36}$/;
/** Insère un modèle à la place choisie : après la section indiquée, ou en tête de page. */
export const addSection = async (type: string, after?: string | null): Promise<Result> => act(async (a) => {
  const t = sectionType(type); if (!t || t.type === "boutique3d") throw new ShopError("Modèle inconnu.");
  const content = { ...cleanContent([...t.fields, ...STYLE_FIELDS], t.defaults) };
  const id = await sql.begin(async (tx) => {
    const ids = (await tx`select id from sections order by position, id`).map((r) => r.id as string), at = after === null ? 0 : after && ids.includes(after) ? ids.indexOf(after) + 1 : ids.length;
    const [s] = await tx`insert into sections (type, name, content, position) values (${t.type}, ${t.name}, ${tx.json(content as never)}, 0) returning id`; ids.splice(at, 0, s.id);
    await tx`update sections s set position = o.ord from unnest(${ids}::uuid[]) with ordinality o(id, ord) where s.id = o.id`; return s.id as string;
  });
  await logActivity(a, "création", "section", id, t.name); return { ok: "Section insérée dans le brouillon.", id };
});
export const saveSection = async (id: string, name: string, raw: Record<string, unknown>): Promise<Result> => act(async (a) => {
  const [s] = await sql`select type from sections where id = ${id}`, t = s && sectionType(s.type); if (!t) throw new ShopError("Section introuvable.");
  await sql`update sections set name = ${String(name).trim().slice(0, 80) || t.name}, content = ${sql.json(cleanContent([...t.fields, ...STYLE_FIELDS], raw) as never)}, updated_at = now() where id = ${id}`;
  await logActivity(a, "modification", "section", id, name); return "Brouillon enregistré.";
});
export const duplicateSection = async (id: string): Promise<Result> => act(async () => {
  const [s] = await sql`select position, type from sections where id = ${id}`; if (!s) throw new ShopError("Section introuvable."); if (s.type === "boutique3d") throw new ShopError("La présentation de la boutique 3D reste unique sur la page.");
  await sql`update sections set position = position + 1 where position > ${s.position}`;
  const [n] = await sql`insert into sections (type, name, content, enabled, position) select type, left(name || ' (copie)', 80), content, enabled, position + 1 from sections where id = ${id} returning id`; return { ok: "Section dupliquée.", id: n.id };
});
export const deleteSection = async (id: string): Promise<Result> => act(async (a) => { await sql`delete from sections where id = ${id}`; await logActivity(a, "suppression", "section", id); return "Section retirée du brouillon."; });
export const toggleSection = async (id: string): Promise<Result> => act(async () => { const [s] = await sql`update sections set enabled = not enabled, updated_at = now() where id = ${id} returning enabled`; return s?.enabled ? "Section activée dans le brouillon." : "Section désactivée dans le brouillon."; });
export const reorderSections = async (ids: string[]): Promise<Result> => act(async () => { await sql`update sections s set position = o.ord from unnest(${ids.filter((i) => UUID.test(i))}::uuid[]) with ordinality o(id, ord) where s.id = o.id`; return "Ordre enregistré dans le brouillon."; });
export const publishSections = async (): Promise<Result> => act(async (a) => {
  const rows = await sql`select id, type, name, content, enabled from sections order by position, id`;
  await sql`insert into section_publications (snapshot, author) values (${sql.json(rows as never)}, ${a.name})`; await logActivity(a, "publication", "sections", "", `${rows.length} sections`); return "Page d'accueil publiée.";
});
export const restorePublication = async (id: number): Promise<Result> => act(async (a) => {
  const [p] = await sql`select snapshot from section_publications where id = ${Number(id)}`; if (!p) throw new ShopError("Version introuvable.");
  await sql.begin(async (tx) => { await tx`delete from sections`; for (const [position, s] of (p.snapshot as { id: string; type: string; name: string; content: object; enabled: boolean }[]).entries()) await tx`insert into sections (id, type, name, content, enabled, position) values (${s.id}, ${s.type}, ${s.name}, ${tx.json(s.content as never)}, ${s.enabled}, ${position})`; });
  await logActivity(a, "restauration", "sections", id); return "Version reprise dans le brouillon. Publiez pour l'appliquer.";
});

const patch = (key: string, v: object) => sql`insert into settings (key, value) values (${key}, ${sql.json(v as never)}) on conflict (key) do update set value = settings.value || excluded.value, updated_at = now()`;
export const savePage = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const slug = str(f, "slug", 40), title = str(f, "title", 100), body = str(f, "body", 30000); if (!/^[a-z-]+$/.test(slug) || !title) throw new ShopError("Donnez un titre à la page.");
  await patch("pages", { [slug]: { title: typo(title), body: typo(body.replace(/\r/g, "")) } }); await logActivity(a, "modification", "page", slug, title); return "Page enregistrée et publiée.";
});
export const saveBrand = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const name = str(f, "name", 60), img = (k: string) => (UUID.test(str(f, k, 36)) ? str(f, k, 36) : null); if (!name) throw new ShopError("Indiquez le nom de la boutique.");
  await patch("brand", { name: typo(name), slogan: typo(str(f, "slogan", 120)), announcement: typo(str(f, "announcement", 160)), about: typo(str(f, "about", 500)), logo: img("logo"), mark: img("mark"), favicon: img("favicon") });
  const wa = str(f, "whatsapp", 30).replace(/\D/g, ""), email = str(f, "email", 120); if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ShopError("Adresse e-mail invalide.");
  await patch("contact", { phone: str(f, "phone", 30), whatsapp: wa.length === 9 ? `221${wa}` : wa, email, address: str(f, "address", 200) });
  await logActivity(a, "modification", "identité"); return "Identité mise à jour sur tout le site.";
});
export const saveMotion = async (raw: unknown): Promise<Result> => act(async (a) => { await patch("motion", cleanMotion(raw)); await logActivity(a, "modification", "vitesse des animations"); return "Vitesses publiées sur la boutique."; });
export const saveBoutique3D = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const t = (k: string) => ({ fond: str(f, `${k}Fond`, 7), texte: str(f, `${k}Texte`, 7) }), v = cleanBoutique3D({ actif: bool(f, "actif"), maison: bool(f, "maison"), vitrine: bool(f, "vitrine"), fond: str(f, "fond", 7), texte: str(f, "texte", 7), style: str(f, "style", 10), forme: str(f, "forme", 10), ajouter: bool(f, "ajouter"), acheter: bool(f, "acheter"), fiche: bool(f, "fiche"), ajout: t("ajout"), achat: t("achat") });
  if (!v.ajouter && !v.acheter) throw new ShopError("Gardez au moins un bouton d'achat : « Ajouter au panier » ou « Acheter maintenant ».");
  if ([v, v.ajout, v.achat].some((x) => contraste(x.fond, x.texte) < 2)) throw new ShopError("Le texte d'un bouton se confond avec son fond. Choisissez deux couleurs plus éloignées.");
  await patch("boutique3d", v); await logActivity(a, "modification", "boutique 3D", "", v.actif ? "activée" : "désactivée"); return v.actif ? "Boutique 3D enregistrée et ouverte aux visiteurs." : "Boutique 3D désactivée : plus personne ne peut y entrer.";
});
export const saveVisitors = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const n = (k: keyof typeof BORNES, l: string) => int(f, k, l, { required: true, min: BORNES[k][0], max: BORNES[k][1] })!;
  const x = { debutMin: n("debutMin", "Départ le plus bas"), debutMax: n("debutMax", "Départ le plus haut"), pasMin: n("pasMin", "Augmentation minimale"), pasMax: n("pasMax", "Augmentation maximale") };
  if (x.debutMin > x.debutMax) throw new ShopError("Le départ le plus bas dépasse le départ le plus haut."); if (x.pasMin > x.pasMax) throw new ShopError("L'augmentation minimale dépasse l'augmentation maximale.");
  const v = cleanPresence({ publicDisplay: bool(f, "publicDisplay"), mode: str(f, "mode", 12), refresh: n("refresh", "Mise à jour"), ...x, plafond: n("plafond", "Nombre à ne pas dépasser"), seuil: n("seuil", "Montrer à partir de"), texte: str(f, "texte", 60), color: str(f, "color", 7), bg: str(f, "bg", 7), position: str(f, "position", 4) });
  if (v.mode === "simulation" && pretendReel(v.texte)) throw new ShopError("En mode simulé, le texte ne peut pas annoncer des visiteurs réels. Changez le texte, ou choisissez « Visiteurs réels ».");
  if (contraste(v.color, v.bg) < 1.6) throw new ShopError("Le texte et le fond ont presque la même couleur. Choisissez-en deux plus éloignées.");
  await patch("visitors", v); await logActivity(a, "modification", "compteur de visiteurs", "", v.publicDisplay ? `affiché, ${v.mode === "reel" ? "visiteurs réels" : "simulation"}` : "désactivé"); return v.publicDisplay ? "Compteur enregistré et visible sur la boutique." : "Compteur enregistré et désactivé.";
});
export const saveSocial = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const id = int(f, "id", "Réseau"), net = NETWORKS.find((n) => n.id === str(f, "icon", 20)); if (!net) throw new ShopError("Choisissez un réseau.");
  const r = socialUrl(net.id, str(f, "value", 300)); if ("error" in r) throw new ShopError(r.error); const v = { name: net.id === "link" ? str(f, "name", 40) || "Lien" : net.name, icon: net.id, url: r.url, active: bool(f, "active") };
  if (id) await sql`update social_links set ${sql(v)} where id = ${id}`; else await sql`insert into social_links (name, icon, url, active, position) values (${v.name}, ${v.icon}, ${v.url}, ${v.active}, (select coalesce(max(position), 0) + 1 from social_links))`; await logActivity(a, id ? "modification" : "création", "réseau", id ?? "", v.name); return "Réseau enregistré.";
});
export const toggleSocial = async (id: number): Promise<Result> => act(async () => { const [s] = await sql`update social_links set active = not active where id = ${Number(id)} returning active`; return s?.active ? "Réseau affiché dans le pied de page." : "Réseau masqué."; });
export const deleteSocial = async (id: number): Promise<Result> => act(async () => { await sql`delete from social_links where id = ${Number(id)}`; return "Réseau supprimé."; });

const FORMAT: Record<string, [RegExp, string]> = { meta: [/^\d{10,20}$/, "10 à 20 chiffres"], tiktok: [/^[A-Z0-9]{18,24}$/, "environ 20 lettres majuscules et chiffres"], snapchat: [/^[0-9a-f]{8}-[0-9a-f-]{27}$/i, "un identifiant du type 1a2b3c4d-…"], google: [/^(G|AW|GT)-[A-Z0-9]{6,14}$/, "un identifiant du type G-XXXXXXX ou AW-XXXXXXX"] };
export const savePixel = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const id = int(f, "id", "Pixel"), provider = str(f, "provider", 20), pixel_id = str(f, "pixel_id", 60), rule = FORMAT[provider]; if (!rule) throw new ShopError("Choisissez une plateforme."); if (!rule[0].test(pixel_id)) throw new ShopError(`Identifiant inattendu. Format : ${rule[1]}.`);
  const events = ["view_product", "add_to_cart", "begin_checkout", "purchase"].filter((e) => bool(f, e)), v = { provider, pixel_id, events, active: bool(f, "active") };
  if (id) await sql`update pixels set ${sql(v)}, last_check_at = null, last_check_ok = null, last_check_detail = null where id = ${id}`; else await sql`insert into pixels ${sql(v)}`; await logActivity(a, id ? "modification" : "création", "pixel", id ?? "", provider); return "Pixel enregistré.";
});
export const togglePixel = async (id: number): Promise<Result> => act(async () => { const [p] = await sql`update pixels set active = not active where id = ${Number(id)} returning active`; return p?.active ? "Pixel activé." : "Pixel désactivé."; });
export const deletePixel = async (id: number): Promise<Result> => act(async () => { await sql`delete from pixels where id = ${Number(id)}`; return "Pixel supprimé."; });
export const checkPixel = async (id: number): Promise<Result> => act(async () => {
  const [p] = await sql`select provider, pixel_id from pixels where id = ${Number(id)}`; if (!p) throw new ShopError("Pixel introuvable.");
  const e = encodeURIComponent(p.pixel_id), url = { meta: `https://connect.facebook.net/signals/config/${e}?v=2.9.0`, tiktok: `https://analytics.tiktok.com/i18n/pixel/config.js?sdkid=${e}`, google: `https://www.googletagmanager.com/gtag/js?id=${e}`, snapchat: `https://tr.snapchat.com/config/com/${e}.js` }[p.provider as "meta"];
  const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null), body = r?.ok ? await r.text() : "";
  const ok = !!r?.ok && body.length > 200 && !/invalid pixel|not found/i.test(body.slice(0, 400)), detail = !r ? "La plateforme n'a pas répondu." : ok ? "La plateforme reconnaît cet identifiant." : `La plateforme ne reconnaît pas cet identifiant (réponse ${r.status}).`;
  await sql`update pixels set last_check_at = now(), last_check_ok = ${ok}, last_check_detail = ${detail} where id = ${Number(id)}`; return ok ? { ok: detail } : { error: detail };
});
export const codeAction = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const n = String(f.get("next") ?? ""); if (n !== String(f.get("confirm") ?? "")) return { error: "Les deux nouveaux codes sont différents." };
  const e = await changeCode(a, String(f.get("current") ?? ""), n); return e ? { error: e } : { ok: "Code modifié. Vos autres appareils sont déconnectés." };
});
export const revokeSession = async (id: string): Promise<Result> => act(async (a) => { await sql`update admin_sessions set revoked_at = now() where id = ${id} and user_id = ${a.id} and revoked_at is null`; await logSecurity("session_revoked", true, "", "Session fermée à distance"); return "Session fermée."; });
export const revokeAll = async (): Promise<Result> => act(async (a) => { const n = (await sql`update admin_sessions set revoked_at = now() where user_id = ${a.id} and revoked_at is null returning id`).length; await logSecurity("session_revoked", true, "", `Déconnexion de tous les appareils (${n})`); return "Tous les appareils sont déconnectés."; });
export const deleteSubscriber = async (email: string): Promise<Result> => act(async () => { await sql`delete from newsletter_subscribers where email = ${email}`; return "Adresse supprimée."; });
export const backupNow = async (): Promise<Result> => act(async (a) => {
  if ((await sql`select 1 from backups where created_at > now() - interval '1 minute'`).length) throw new ShopError("Une sauvegarde vient d'être faite. Patientez une minute.");
  const b = await sauvegarder("manuelle"); await logActivity(a, "sauvegarde", "base", b.id); return `Sauvegarde vérifiée : ${b.rows} lignes copiées.`;
});
