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
const SERIF = "font-family:Georgia,'Times New Roman',serif", SANS = "font-family:Helvetica,Arial,sans-serif", OR = "#a8843a", GRIS = "#6b665c", TRAIT = "#e6dfd0";
const T = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
const quand = (d: Date | string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { ...o, timeZone: "Africa/Dakar" }).format(new Date(d));
const titre = (t: string) => `<tr><td style="padding:34px 24px 0;${SERIF};font-size:22px;line-height:28px;color:#0a0a0a">${t}</td></tr>`;
const ligne = (l: string, v: string, fort = false) => `<tr><td style="padding:9px 12px 9px 0;border-bottom:1px solid ${TRAIT};${SANS};font-size:15px;line-height:21px;color:${GRIS}">${l}</td><td align="right" style="padding:9px 0;border-bottom:1px solid ${TRAIT};${SANS};font-size:15px;line-height:21px;color:#0a0a0a${fort ? ";font-weight:bold" : ""}">${v}</td></tr>`;
const bouton = (href: string, t: string, plein: boolean) => `<a href="${esc(href)}" style="display:inline-block;margin:0 8px 10px 0;padding:13px 20px;${SANS};font-size:15px;line-height:18px;text-decoration:none;border:1px solid #0a0a0a;border-radius:4px;${plein ? "background:#0a0a0a;color:#ffffff" : "background:#ffffff;color:#0a0a0a"}">${t}</a>`;

/** Sans caractère que le modèle EmailJS transformerait en code HTML dans l'objet. */
export function mailSubject(o: MailOrder, again = false) {
  const net = (s: string) => s.replace(/['`]/g, "’").replace(/[&<>"/={}\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();
  return `${again ? "Renvoi · " : ""}Nouvelle commande n° ${o.id} · ${net(o.customer_name).slice(0, 60)} · ${formatPrice(o.total).replace(/[\u202f\u00a0]/g, " ")}`;
}
export function mailBody(o: MailOrder, s: MailShop) {
  const k = phoneKey(o.phone), wa = k.length === 9 ? `221${k}` : k, n = o.items.reduce((a, l) => a + l.quantity, 0), prenom = o.customer_name.trim().split(/\s+/)[0];
  const photo = (l: MailItem, w: number) => l.media_id ? `<img src="${s.url}/courriel/${l.media_id}/photo.jpg" width="${w}" alt="${esc(l.name)}" style="display:block;width:100%;max-width:${w}px;height:auto;border:0;border-radius:6px">` : `<div style="padding:34px 8px;background:#f7f4ed;border-radius:6px;text-align:center;${SANS};font-size:13px;line-height:18px;color:${GRIS}">Aucune photo sur la fiche</div>`;
  const detail = (l: string, v: string, fort = false) => `<tr><td style="padding:3px 8px 3px 0;white-space:nowrap;${SANS};font-size:13px;line-height:20px;color:${GRIS}">${l}</td><td align="right" style="padding:3px 0;white-space:nowrap;${SANS};font-size:${fort ? 15 : 14}px;line-height:20px;color:#0a0a0a${fort ? ";font-weight:bold" : ""}">${v}</td></tr>`;
  const grand = (l: MailItem) => `<tr><td style="padding:20px 24px 0"><table ${T} width="100%"><tr><td width="40%" valign="top" style="width:40%;padding:0 16px 20px 0;border-bottom:1px solid ${TRAIT}">${photo(l, 230)}</td><td valign="middle" style="padding:0 0 20px;border-bottom:1px solid ${TRAIT}"><div style="${SERIF};font-size:19px;line-height:25px;color:#0a0a0a">${esc(l.name)}</div>${l.variant_name ? `<div style="padding-top:3px;${SANS};font-size:14px;line-height:20px;color:${OR}">${esc(l.variant_name)}</div>` : ""}<table ${T} width="100%" style="margin-top:10px">${detail("Quantité", String(l.quantity), true)}${detail("Prix unitaire", F(l.unit_price))}${detail("Sous-total", F(l.unit_price * l.quantity), true)}</table></td></tr></table></td></tr>`;
  // Très longue commande : au-delà de seize lignes, une présentation resserrée garde l'e-mail entier (EmailJS limite un envoi à 50 Ko), toujours avec la photo de chaque article.
  const petit = (l: MailItem) => `<tr><td width="70" style="padding:0 12px 10px 0"><img src="${l.media_id ? `${s.url}/courriel/${l.media_id}/photo.jpg` : `${s.url}/brand/mark.png`}" width="58" alt=""></td><td style="${SANS};font-size:14px;padding-bottom:10px">${esc(l.name)}${l.variant_name ? ` · ${esc(l.variant_name)}` : ""}<br>${l.quantity} × ${F(l.unit_price)}</td><td align="right" style="${SANS};font-size:14px;padding-bottom:10px"><b>${F(l.unit_price * l.quantity)}</b></td></tr>`;
  const big = o.items.length <= 16 ? 16 : 6;
  const promo = o.promo_code ? ligne("Code promotionnel", esc(o.promo_code), true) : o.promotion_label ? ligne("Promotion appliquée", esc(o.promotion_label)) : "";
  return `<div style="display:none;max-height:0;overflow:hidden">${esc(o.customer_name)}, ${esc(fullAddress(o))} : ${n} article${n > 1 ? "s" : ""}, ${F(o.total)}</div>
<table ${T} width="100%" bgcolor="#f1ece0" style="background:#f1ece0"><tr><td align="center" style="padding:24px 8px">
<table ${T} width="100%" bgcolor="#ffffff" style="max-width:600px;background:#ffffff;text-align:left">
<tr><td align="center" bgcolor="#0a0a0a" style="padding:34px 24px 36px;background:#0a0a0a"><img src="${s.url}${s.logo ? `/courriel/${s.logo}/logo.png` : "/brand/logo.png"}" width="118" alt="${esc(s.name)}" style="display:block;margin:0 auto;width:118px;height:auto;border:0;color:#d9bf7f;${SERIF};font-size:26px">
<div style="padding-top:12px;${SERIF};font-size:18px;line-height:24px;color:#d9bf7f">${esc(s.name)}</div>
<div style="padding-top:20px;${SERIF};font-size:27px;line-height:35px;color:#ffffff">NOUVELLE COMMANDE REÇUE</div>
<div style="padding-top:10px;${SANS};font-size:16px;line-height:24px;color:#d8d2c5">${esc(prenom)} vient de commander ${n} article${n > 1 ? "s" : ""}. La commande est bien enregistrée.</div></td></tr>
<tr><td bgcolor="#f7f4ed" style="padding:24px;background:#f7f4ed"><table ${T} width="100%"><tr><td valign="top" style="${SANS};font-size:14px;line-height:22px;color:${GRIS}">Commande<div style="${SERIF};font-size:26px;line-height:32px;color:#0a0a0a">n° ${o.id}</div></td><td valign="top" align="right" style="${SANS};font-size:14px;line-height:22px;color:${GRIS}">${o.shipping_pending ? "Total hors livraison" : "Total à payer"}<div style="${SERIF};font-size:26px;line-height:32px;color:#0a0a0a;white-space:nowrap">${F(o.total)}</div></td></tr></table>
<table ${T} width="100%" style="margin-top:14px;border-top:1px solid ${TRAIT}">${ligne("Date", esc(quand(o.created_at, { weekday: "long", day: "numeric", month: "long", year: "numeric" })))}${ligne("Heure (Dakar)", esc(quand(o.created_at, { hour: "2-digit", minute: "2-digit", second: "2-digit" })))}${ligne("Statut", esc(ORDER_STATUS[o.status as OrderStatus] ?? o.status), true)}</table></td></tr>
${titre("Produits commandés")}
${o.items.slice(0, big).map(grand).join("\n")}${o.items.length > big ? `<tr><td style="padding:20px 24px 0"><table ${T} width="100%">${o.items.slice(big).map(petit).join("")}</table></td></tr>` : ""}
${titre("Client et livraison")}
<tr><td style="padding:14px 24px 0;${SANS};font-size:16px;line-height:25px;color:#0a0a0a"><b>${esc(o.customer_name)}</b><br><a href="tel:${esc(o.phone.replace(/[^+\d]/g, ""))}" style="color:#0a0a0a">${esc(o.phone)}</a><br>${esc(fullAddress(o))}<br><span style="color:${GRIS}">Livraison : ${esc(o.zone_name)}</span></td></tr>
${o.comment ? `<tr><td style="padding:16px 24px 0"><table ${T} width="100%"><tr><td bgcolor="#f7f4ed" style="padding:16px 18px;background:#f7f4ed;border-radius:6px;${SANS};font-size:16px;line-height:24px;color:#0a0a0a"><span style="font-size:14px;color:${OR}">Commentaire du client</span><br>${esc(o.comment).replace(/\n/g, "<br>")}</td></tr></table></td></tr>` : ""}
${titre("Récapitulatif")}
<tr><td style="padding:8px 24px 0"><table ${T} width="100%">${ligne("Sous-total des produits", F(o.subtotal))}${ligne("Réduction", o.discount ? `−${F(o.discount)}` : "Aucune")}${promo}${ligne("Frais de livraison", o.shipping_pending ? "À convenir avec le client" : o.shipping ? F(o.shipping) : "Offerts")}${ligne("Mode de paiement", esc(o.payment))}${ligne("État du paiement", esc(PAYMENT_STATUS[o.payment_status as PaymentStatus] ?? o.payment_status))}
<tr><td bgcolor="#0a0a0a" style="padding:18px 12px 18px 18px;background:#0a0a0a;${SANS};font-size:16px;line-height:22px;color:#d9bf7f">${o.shipping_pending ? "Total hors livraison" : "Montant total à payer"}</td><td align="right" bgcolor="#0a0a0a" style="padding:18px 18px 18px 0;background:#0a0a0a;${SERIF};font-size:24px;line-height:30px;color:#ffffff;white-space:nowrap">${F(o.total)}</td></tr></table></td></tr>
<tr><td style="padding:28px 24px 26px">${bouton(`${s.url}/admin/commandes/${o.id}`, "Ouvrir la commande", true)}${bouton(`https://wa.me/${wa}`, "WhatsApp", false)}${bouton(`tel:${o.phone.replace(/[^+\d]/g, "")}`, "Appeler", false)}</td></tr>
<tr><td align="center" bgcolor="#0a0a0a" style="padding:30px 24px 32px;background:#0a0a0a;${SANS};font-size:14px;line-height:23px;color:#d8d2c5"><div style="${SERIF};font-size:22px;line-height:28px;color:#d9bf7f">${esc(s.name)}</div><div style="padding:8px 0 12px">Merci à toute l’équipe pour le soin apporté à cette commande.</div>${[s.phone, s.address].filter(Boolean).map(esc).join(" · ")}${s.email ? `<br><a href="mailto:${esc(s.email)}" style="color:#d8d2c5">${esc(s.email)}</a>` : ""}<br><a href="${s.url}" style="color:#d8d2c5">${esc(s.url.replace(/^https?:\/\//, ""))}</a></td></tr>
</table></td></tr></table>`;
}
