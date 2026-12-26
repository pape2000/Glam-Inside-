import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Act } from "@/components/admin/client";
import { fmtDate, Head, Panel, Pill } from "@/components/admin/ui";
import { Icon, src } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { loadLines, priceCart } from "@/lib/cart";
import { sql } from "@/lib/db";
import { ETATS, etatSql, type Etat } from "@/lib/paniers";
import { formatPrice, phoneKey, type Zone } from "@/lib/pricing";
import { getSettings, siteUrl } from "@/lib/settings";
import { eraseCartContact, markContacted } from "../../../../actions/orders";
export const metadata: Metadata = { title: "Panier" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin(); const { id } = await params; if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) notFound();
  const [c] = await sql`select c.*, ${etatSql()} etat, o.id oid, to_jsonb(z) zone from carts c left join orders o on o.cart_id = c.id left join delivery_zones z on z.id = c.zone_id where c.id = ${id}`; if (!c) notFound();
  if (c.oid) redirect(`/admin/commandes/${c.oid}`); if (c.merged_into) redirect(`/admin/commandes/paniers/${c.merged_into}`);
  const z = c.zone as { id: number; name: string; areas: string[]; fee: number; free_from: number | null; delay: string; on_call: boolean } | null, zone: Zone | null = z ? { id: z.id, name: z.name, areas: z.areas, fee: z.fee, freeFrom: z.free_from, delay: z.delay, onCall: z.on_call } : null;
  const [lines, { brand }] = await Promise.all([loadLines(sql, id), getSettings()]), t = await priceCart(lines, c.promo_code, zone), etat = c.etat as Etat, [nom, ton] = ETATS[etat];
  const k = phoneKey(c.phone ?? ""), complet = k.length >= 9, wa = k.length === 9 ? `221${k}` : k, n = lines.reduce((s, l) => s + l.quantity, 0);
  const msg = `Bonjour${c.customer_name ? ` ${c.customer_name.split(" ")[0]}` : ""}, votre panier ${brand.name} est toujours disponible (${lines.map((l) => l.name).join(", ")}). Souhaitez-vous que nous finalisions la commande ensemble ? ${siteUrl()}`;
  const infos: [string, string | null][] = [["Nom", c.customer_name], ["Téléphone", c.phone], ["Adresse de livraison", c.address], ["Zone de livraison", zone?.name ?? null], ...(c.comment ? [["Commentaire", c.comment] as [string, string]] : [])];
  const etapes: [string, Date | null][] = [["Panier créé", c.created_at], ["Formulaire de commande ouvert", c.checkout_at], ["Dernière activité", c.updated_at], ["Panier abandonné", etat === "abandonne" ? new Date(+c.updated_at + 36e5) : null], ["Client relancé", c.contacted_at]];
  return (
    <><Head back={{ href: `/admin/commandes/paniers?etat=${etat}`, label: "Paniers" }} title={<span className="flex flex-wrap items-center gap-x-4 gap-y-2">{c.customer_name || "Client non identifié"} <Pill tone={ton}>{nom}</Pill></span>} text={`${n} article${n > 1 ? "s" : ""}, ${formatPrice(t.total)}. Dernière activité le ${fmtDate(c.updated_at)}.`}>
        {complet && <><a className="abtn" href={`tel:+${wa}`}><Icon name="phone" />Appeler</a><a className="abtn abtn-p" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`}>Écrire sur WhatsApp</a></>}</Head>
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]"><div className="space-y-6">
        <Panel title="Produits ajoutés">{lines.length ? <><ul className="divide-y divide-trait">{lines.map((l) => <li key={l.id} className="flex items-center gap-4 py-3 first:pt-0"><span className="size-16 flex-none overflow-hidden rounded-lg bg-ivoire">{l.imageId && <img src={src(l.imageId, 320, true)} alt="" className="h-full w-full object-cover" />}</span><span className="min-w-0 flex-1"><Link href={`/admin/produits/${l.productId}`} className="break-words font-medium hover:underline">{l.name}</Link>{l.variant && <span className="block text-sm text-pierre">{l.variant}</span>}<span className="block text-sm tabular-nums text-pierre">{l.quantity} × {formatPrice(l.unitPrice)}</span>{!l.available && <span className="block text-sm text-alerte">{l.max ? `Il n'en reste que ${l.max}.` : "N'est plus disponible."}</span>}</span><span className="whitespace-nowrap tabular-nums">{formatPrice(l.quantity * l.unitPrice)}</span></li>)}</ul>
          <dl className="mt-4 space-y-2 border-t border-trait pt-4 tabular-nums">{([["Sous-total", formatPrice(t.subtotal)], ...(t.discount ? [[`Remise${c.promo_code ? ` · ${c.promo_code}` : ""}`, `−${formatPrice(t.discount)}`]] : []), [zone ? `Livraison · ${zone.name}` : "Livraison", !zone ? "Zone non choisie" : zone.onCall ? "À convenir" : t.shipping ? formatPrice(t.shipping) : "Offerte"]] as [string, string][]).map(([l, v]) => <div key={l} className="flex justify-between gap-4"><dt className="text-pierre">{l}</dt><dd className="text-right">{v}</dd></div>)}<div className="flex justify-between gap-4 border-t border-trait pt-3 text-lg font-medium"><dt>{zone && !zone.onCall ? "Montant total" : "Montant total, hors livraison"}</dt><dd className="whitespace-nowrap">{formatPrice(t.total)}</dd></div></dl></> : <p className="text-pierre">Le visiteur a retiré tous ses articles.</p>}</Panel>
      </div><div className="space-y-6">
        <Panel title="Client"><dl className="space-y-4">{infos.map(([l, v]) => <div key={l}><dt className="text-sm text-pierre">{l}</dt><dd className={v ? "whitespace-pre-line break-words" : "text-pierre"}>{v || "Non renseigné"}</dd></div>)}</dl>
          <p className="mt-5 text-sm text-pierre">{complet ? "Informations écrites par le client dans le formulaire de commande." : c.phone ? "Le numéro est incomplet : il ne permet pas d'appeler." : "Sans numéro de téléphone, ce client ne peut pas être recontacté."}</p>
          {(complet || c.customer_name || c.phone || c.address || c.comment) && <div className="mt-5 flex flex-wrap gap-2 border-t border-trait pt-5">{c.phone && c.recovery === "none" && <Act run={markContacted.bind(null, id)}><Icon name="check" className="size-4" />Noter comme relancé</Act>}<Act className="abtn abtn-d" run={eraseCartContact.bind(null, id)} title="Effacer ces coordonnées ?" confirm="Le nom, le téléphone, l'adresse et le commentaire disparaissent de ce panier. Les produits restent. Cette action ne peut pas être défaite.">Effacer les coordonnées</Act></div>}</Panel>
        <Panel title="Déroulement"><ol className="space-y-4">{etapes.filter(([, d]) => d).map(([l, d]) => <li key={l} className="border-l-2 border-or/50 pl-4"><p>{l}</p><p className="text-sm text-pierre">{fmtDate(d)}</p></li>)}</ol></Panel>
      </div></div></>
  );
}
