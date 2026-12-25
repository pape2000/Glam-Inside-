import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Act, ActionForm, Area, Field } from "@/components/admin/client";
import { delTone, fmtDate, Head, orderTone, Panel, payTone, Pill } from "@/components/admin/ui";
import { Icon, src } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { DELIVERY_STATUS, NEXT_STATUS, ORDER_STATUS, PAYMENT_STATUS, type DeliveryStatus, type OrderStatus, type PaymentStatus } from "@/lib/order-status";
import { PROVIDERS } from "@/lib/payments";
import { formatPrice, phoneKey } from "@/lib/pricing";
import { siteUrl } from "@/lib/settings";
import { receivePayment, saveDelivery, saveNote, setStatus } from "../../../actions/orders";
export const metadata: Metadata = { title: "Commande" };
const VERB: Partial<Record<OrderStatus, string>> = { confirmed: "Confirmer", preparing: "Mettre en préparation", shipped: "Marquer expédiée", delivered: "Marquer livrée", cancelled: "Annuler", refunded: "Rembourser" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin(); const id = Number((await params).id); if (!Number.isSafeInteger(id)) notFound();
  const [o] = await sql`select o.*, d.status dstatus, d.courier_name, d.courier_phone, d.note dnote from orders o left join deliveries d on d.order_id = o.id where o.id = ${id}`; if (!o) notFound();
  const [items, events, payments] = await Promise.all([sql`select * from order_items where order_id = ${id} order by id`, sql`select * from order_events where order_id = ${id} order by id desc`, sql`select * from payments where order_id = ${id} order by id`]);
  const s = o.status as OrderStatus, next = NEXT_STATUS[s].filter((x) => x !== "refunded" || o.payment_status === "paid"), k = phoneKey(o.phone), wa = k.length === 9 ? `221${k}` : k, closed = ["cancelled", "refunded"].includes(s);
  const msg = `Bonjour ${o.customer_name.split(" ")[0]}, ici Glam’Inside au sujet de votre commande n° ${o.id} (${formatPrice(o.total)}). Suivi : ${siteUrl()}/commande/${o.token}`;
  return (
    <><Head back={{ href: "/admin/commandes", label: "Commandes" }} title={<span className="flex flex-wrap items-center gap-4">Commande n° {o.id} <Pill tone={orderTone[s]}>{ORDER_STATUS[s]}</Pill></span>} text={fmtDate(o.created_at)}>
        <Link href={`/admin/recu/${id}`} target="_blank" className="abtn"><Icon name="print" />Imprimer le reçu</Link>
        {next.map((n) => n === "cancelled" || n === "refunded" ? <Act key={n} run={setStatus.bind(null, id, n)} className="abtn abtn-d" title={n === "cancelled" ? "Annuler cette commande ?" : "Enregistrer un remboursement ?"} confirm={n === "cancelled" ? "Les articles retournent en stock. Cette action ne peut pas être défaite." : `Confirmez que vous avez rendu ${formatPrice(o.total)} au client. Le site n'envoie pas l'argent lui-même.`}>{VERB[n]}</Act> : <Act key={n} run={setStatus.bind(null, id, n)} className={`abtn ${n === next[0] ? "abtn-p" : ""}`}>{VERB[n]}</Act>)}
      </Head>
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]"><div className="space-y-6">
        <Panel title="Articles"><ul className="divide-y divide-trait">{items.map((l) => <li key={l.id} className="flex items-center gap-4 py-3 first:pt-0"><span className="size-16 flex-none overflow-hidden rounded-lg bg-ivoire">{l.media_id && <img src={src(l.media_id, 320)} alt="" className="h-full w-full object-cover" />}</span><span className="min-w-0 flex-1">{l.product_id ? <Link href={`/admin/produits/${l.product_id}`} className="font-medium hover:underline">{l.name}</Link> : l.name}{l.variant_name && <span className="block text-sm text-pierre">{l.variant_name}</span>}<span className="block text-sm tabular-nums text-pierre">{l.quantity} × {formatPrice(l.unit_price)}</span></span><span className="tabular-nums">{formatPrice(l.quantity * l.unit_price)}</span></li>)}</ul>
          <dl className="mt-4 space-y-2 border-t border-trait pt-4 tabular-nums">{([["Sous-total", formatPrice(o.subtotal)], ...(o.discount ? [[`Remise · ${o.promotion_label}`, `−${formatPrice(o.discount)}`]] : []), [`Livraison · ${o.zone_name}`, o.shipping ? formatPrice(o.shipping) : "Offerte"]] as [string, string][]).map(([l, v]) => <div key={l} className="flex justify-between"><dt className="text-pierre">{l}</dt><dd>{v}</dd></div>)}<div className="flex justify-between border-t border-trait pt-3 text-lg font-medium"><dt>Total</dt><dd>{formatPrice(o.total)}</dd></div></dl></Panel>
        <Panel title="Livraison" aside={<Pill tone={delTone[o.dstatus]}>{DELIVERY_STATUS[o.dstatus as DeliveryStatus]}</Pill>}>{closed ? <p className="text-pierre">Cette commande est close.</p> : <ActionForm action={saveDelivery} submit="Enregistrer la livraison"><input type="hidden" name="id" value={id} /><div className="grid gap-5 sm:grid-cols-2"><Field label="Statut" name="status" className="sm:col-span-2"><select id="f-status" name="status" key={o.dstatus} defaultValue={o.dstatus} className="champ">{Object.entries(DELIVERY_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field><Field label="Nom du livreur" name="courier_name" defaultValue={o.courier_name} /><Field label="Téléphone du livreur" name="courier_phone" type="tel" defaultValue={o.courier_phone} /><Area label="Remarque" name="note" rows={2} defaultValue={o.dnote} className="sm:col-span-2" /></div></ActionForm>}</Panel>
        <Panel title="Historique"><ol className="space-y-4">{events.map((e) => <li key={e.id} className="border-l-2 border-or/50 pl-4"><p>{e.detail}</p><p className="text-sm text-pierre">{fmtDate(e.created_at)} · {e.actor}</p></li>)}</ol></Panel>
      </div><div className="space-y-6">
        <Panel title="Client"><p className="font-medium">{o.customer_name}</p><p className="mt-1">{o.address}<br />{o.district}, {o.city}</p>{o.instructions && <p className="mt-3 rounded-lg bg-ivoire px-4 py-3 text-[.9375rem]">{o.instructions}</p>}<div className="mt-5 flex flex-wrap gap-2"><a className="abtn" href={`tel:${o.phone.replace(/[^+\d]/g, "")}`}><Icon name="phone" />{o.phone}</a><a className="abtn" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`}>WhatsApp</a></div></Panel>
        <Panel title="Paiement" aside={<Pill tone={payTone[o.payment_status]}>{PAYMENT_STATUS[o.payment_status as PaymentStatus]}</Pill>}><p>{PROVIDERS.find((p) => p.id === o.payment_method)?.label ?? o.payment_method}</p>{payments.map((p) => <p key={p.id} className="mt-2 text-sm text-pierre">{formatPrice(p.amount)} · {PAYMENT_STATUS[p.status as PaymentStatus].toLowerCase()} · {p.confirmed_by ?? "en attente"} · {fmtDate(p.updated_at)}</p>)}{!closed && o.payment_status !== "paid" && <div className="mt-5"><Act run={receivePayment.bind(null, id)} className="abtn" title="Avez-vous reçu ce paiement ?" confirm={`Confirmez seulement si vous avez réellement encaissé ${formatPrice(o.total)}.`}><Icon name="check" />Paiement reçu</Act></div>}</Panel>
        <Panel title="Note interne"><ActionForm action={saveNote} submit="Enregistrer la note"><input type="hidden" name="id" value={id} /><Area label="Visible de vous seul" name="note" rows={3} defaultValue={o.admin_note} /></ActionForm></Panel>
      </div></div></>
  );
}
