import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/admin/client";
import { fmtDate } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { PAYMENT_STATUS, type PaymentStatus } from "@/lib/order-status";
import { PROVIDERS } from "@/lib/payments";
import { fullAddress, formatPrice } from "@/lib/pricing";
import { readSettings } from "@/lib/settings";
export const metadata: Metadata = { title: "Reçu" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin(); const id = Number((await params).id); if (!Number.isSafeInteger(id)) notFound();
  const [o] = await sql`select * from orders where id = ${id}`; if (!o) notFound();
  const items = await sql`select * from order_items where order_id = ${id} order by id`, { brand, contact } = await readSettings();
  return (
    <main className="mx-auto max-w-3xl px-8 py-12 print:p-0"><div className="no-print mb-10 flex justify-end"><PrintButton /></div>
      <header className="flex items-start justify-between gap-8 border-b border-noir pb-7"><div><img src={brand.logo ? `/media/${brand.logo}/320` : "/brand/logo.png"} alt={brand.name} width={279} height={311} className="h-28 w-auto object-contain" /></div><div className="text-right"><h1 className="font-display text-3xl">{o.payment_status === "paid" ? "Reçu" : "Bon de commande"} n° {o.id}</h1><p>{fmtDate(o.created_at)}</p><p className="mt-3 text-sm">{contact.phone}<br />{contact.email}{contact.address && <><br />{contact.address}</>}</p></div></header>
      <section className="grid grid-cols-2 gap-8 py-7"><div><h2 className="font-medium">Livraison</h2><p>{o.customer_name}<br />{o.phone}<br />{fullAddress(o as never)}{o.delivery_time && <><br />Moment souhaité : {o.delivery_time}</>}{o.comment && <><br />Commentaire : {o.comment}</>}</p></div><div><h2 className="font-medium">Paiement</h2><p>{PROVIDERS.find((p) => p.id === o.payment_method)?.label}<br />{PAYMENT_STATUS[o.payment_status as PaymentStatus]}</p></div></section>
      <table className="w-full text-left tabular-nums"><thead className="border-y border-noir/40 text-sm"><tr><th className="py-2.5 font-medium">Article</th><th className="py-2.5 text-right font-medium">Prix</th><th className="py-2.5 text-right font-medium">Qté</th><th className="py-2.5 text-right font-medium">Montant</th></tr></thead><tbody className="divide-y divide-trait">{items.map((l) => <tr key={l.id}><td className="py-3 pr-4">{l.name}{l.variant_name && ` · ${l.variant_name}`}</td><td className="py-3 text-right">{formatPrice(l.unit_price)}</td><td className="py-3 text-right">{l.quantity}</td><td className="py-3 text-right">{formatPrice(l.unit_price * l.quantity)}</td></tr>)}</tbody></table>
      <dl className="ml-auto mt-5 w-72 space-y-1.5 tabular-nums"><div className="flex justify-between"><dt>Sous-total</dt><dd>{formatPrice(o.subtotal)}</dd></div>{o.discount > 0 && <div className="flex justify-between"><dt>Remise ({o.promotion_label})</dt><dd>−{formatPrice(o.discount)}</dd></div>}<div className="flex justify-between"><dt>Livraison ({o.zone_name})</dt><dd>{o.shipping_pending ? "À confirmer" : o.shipping ? formatPrice(o.shipping) : "Offerte"}</dd></div><div className="flex justify-between border-t border-noir pt-2.5 text-lg font-medium"><dt>{o.shipping_pending ? "Total hors livraison" : "Total"}</dt><dd>{formatPrice(o.total)}</dd></div></dl>
      <p className="mt-14 text-center">Merci de votre confiance.</p></main>
  );
}
