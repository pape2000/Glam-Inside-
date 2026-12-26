import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sql, dbReady } from "@/lib/db";
import { formatPrice, fullAddress } from "@/lib/pricing";
import { ORDER_STATUS, PAYMENT_STATUS, type OrderStatus, type PaymentStatus } from "@/lib/order-status";
import { getSettings } from "@/lib/settings";
import { Courriel } from "@/components/shop/courriel";
import { Purchase } from "@/components/shop/purchase";
export const metadata: Metadata = { title: "Votre commande", robots: { index: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";
const STEPS: OrderStatus[] = ["pending", "confirmed", "preparing", "shipped", "delivered"];
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!dbReady || !/^[0-9a-f-]{36}$/.test(token)) notFound();
  const [o] = await sql`select * from orders where token = ${token}`; if (!o) notFound();
  const items = await sql`select name, variant_name, unit_price, quantity from order_items where order_id = ${o.id} order by id`, { contact } = await getSettings();
  const [mail] = await sql`select 1 from order_emails where order_id = ${o.id} and status <> 'sent' and created_at > now() - interval '1 day'`;
  const at = STEPS.indexOf(o.status), off = o.status === "cancelled" || o.status === "refunded";
  const real = o.payment_status === "paid" || at >= 1;
  return (
    <div className="wrap max-w-5xl py-14 md:py-24"><h1 className="t1">{off ? `Commande ${ORDER_STATUS[o.status as OrderStatus].toLowerCase()}` : o.status === "pending" ? `Merci, ${o.customer_name.split(" ")[0]}` : ORDER_STATUS[o.status as OrderStatus]}</h1>
      <p className="mt-6 max-w-xl text-lg text-pierre">Commande n° <strong className="font-medium text-noir">{o.id}</strong>. {o.status === "pending" && `Nous vous appelons au ${o.phone} pour la confirmer.`} Gardez l&apos;adresse de cette page pour suivre votre commande.</p>
      {!off && <ol className="mt-12 grid grid-cols-5 gap-2">{STEPS.map((s, i) => <li key={s} aria-current={i === at ? "step" : undefined} className={`border-t-2 pt-3 text-xs sm:text-sm ${i <= at ? "border-or font-medium" : "border-trait text-pierre"}`}>{ORDER_STATUS[s]}</li>)}</ol>}
      <div className="mt-14 grid gap-12 md:grid-cols-[1.4fr_1fr]">
        <section><h2 className="t3">Articles</h2><ul className="mt-4 divide-y divide-trait border-y border-trait">{items.map((l, i) => <li key={i} className="flex justify-between gap-4 py-4"><span><span className="nom">{l.name}</span>{l.variant_name && <span className="block text-sm text-pierre">{l.variant_name}</span>}<span className="block text-sm text-pierre">{l.quantity} × {formatPrice(l.unit_price)}</span></span><span className="tabular-nums">{formatPrice(l.unit_price * l.quantity)}</span></li>)}</ul>
          <dl className="mt-5 space-y-2 tabular-nums"><div className="flex justify-between"><dt>Sous-total</dt><dd>{formatPrice(o.subtotal)}</dd></div>{o.discount > 0 && <div className="flex justify-between text-ok"><dt>Remise · {o.promotion_label}</dt><dd>−{formatPrice(o.discount)}</dd></div>}<div className="flex justify-between"><dt>Livraison · {o.zone_name}</dt><dd>{o.shipping_pending ? "À confirmer avec vous" : o.shipping ? formatPrice(o.shipping) : "Offerte"}</dd></div><div className="flex justify-between border-t border-noir/20 pt-3 font-medium"><dt>{o.shipping_pending ? "Total hors livraison" : "Total"}</dt><dd>{formatPrice(o.total)}</dd></div></dl></section>
        <section className="cadre-s h-fit bg-ivoire p-7"><h2 className="t3">Livraison</h2><p className="mt-3">{o.customer_name}<br />{fullAddress(o as never)}</p>{o.comment && <p className="mt-3"><span className="block text-sm text-pierre">Votre commentaire</span><span className="whitespace-pre-line break-words">{o.comment}</span></p>}{o.delivery_time && <p className="mt-3">Moment souhaité : {o.delivery_time}</p>}{o.zone_delay && <p className="mt-3 text-pierre">Délai : {o.zone_delay}</p>}<h2 className="t3 mt-8">Paiement</h2><p className="mt-3">{o.payment_method === "cod" ? "À la livraison" : "En ligne"} · {PAYMENT_STATUS[o.payment_status as PaymentStatus].toLowerCase()}</p></section>
      </div>
      <div className="no-print mt-14 flex flex-wrap items-center gap-6"><Link href="/collections" className="btn btn-noir">Continuer mes achats</Link>{contact.whatsapp && <a className="lien" href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(`Bonjour, au sujet de ma commande n° ${o.id}`)}`}>Une question sur cette commande</a>}</div>
      {mail && <Courriel token={token} />}
      {real && !off && !o.purchase_tracked && <Purchase token={token} id={o.id} total={o.total} />}
    </div>
  );
}
