import type { Metadata } from "next";
import Link from "next/link";
import { AutoFilter } from "@/components/admin/client";
import { DeliverButton } from "@/components/admin/order-actions";
import { Empty, fmtDate, groupTone, Head, OrderTabs, Pager, Panel, payTone, Pill, T } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { GROUPS, groupOf, IN_GROUP, PAYMENT_STATUS, type Group, type PaymentStatus } from "@/lib/order-status";
import { formatPrice, phoneKey } from "@/lib/pricing";
export const metadata: Metadata = { title: "Commandes" };
const N = 25, day = (s?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && !Number.isNaN(Date.parse(s!)) ? s! : null);
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin(); const sp = await searchParams, page = Math.max(1, Math.min(9999, Number(sp.page) || 1)), q = (sp.q ?? "").trim().slice(0, 80), du = day(sp.du), au = day(sp.au), st = Object.hasOwn(GROUPS, sp.vue ?? "") ? (sp.vue as Group) : null, pk = phoneKey(q);
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`, id = /^\d{1,9}$/.test(q) ? Number(q) : -1;
  const w = sql`true ${st ? sql`and status = any(${IN_GROUP[st]}::order_status[])` : sql``} ${du ? sql`and created_at >= ${du}::date` : sql``} ${au ? sql`and created_at < ${au}::date + 1` : sql``} ${q ? sql`and (id = ${id} or customer_name ilike ${like} or district ilike ${like} or address ilike ${like} ${pk.length >= 4 ? sql`or phone_key like ${`%${pk}%`}` : sql``})` : sql``}`;
  const [rows, [{ n }], [{ all, todo }]] = await Promise.all([sql`select o.*, (select sum(quantity)::int from order_items where order_id = o.id) items from orders o where ${w} order by id desc limit ${N} offset ${(page - 1) * N}`, sql`select count(*)::int n from orders where ${w}`, sql`select count(*)::int as all, count(*) filter (where status in ('pending','confirmed','preparing','shipped'))::int todo from orders`]);
  const href = (p: number) => `/admin/commandes?${new URLSearchParams({ ...sp, page: String(p) })}`;
  return (
    <><Head title="Commandes" text={todo ? `${todo} commande${todo > 1 ? "s" : ""} à traiter.` : "Toutes les commandes sont traitées."} /><OrderTabs current="/admin/commandes" />
      <AutoFilter className="mb-5 flex flex-wrap items-center gap-3 max-md:gap-x-2">{st && <input type="hidden" name="vue" value={st} />}<input type="search" name="q" defaultValue={q} placeholder="Numéro, nom, téléphone ou adresse" aria-label="Rechercher une commande" className="champ min-w-60 flex-1 max-md:basis-full" /><label className="flex items-center gap-2 text-sm text-pierre max-md:flex-1">Du<input type="date" name="du" defaultValue={du ?? ""} className="champ min-w-0 flex-1" /></label><label className="flex items-center gap-2 text-sm text-pierre max-md:flex-1">au<input type="date" name="au" defaultValue={au ?? ""} className="champ min-w-0 flex-1" /></label></AutoFilter>
      {st && <p className="mb-4 flex flex-wrap items-center gap-3"><Pill tone={groupTone[st]}>{GROUPS[st]}</Pill><Link href="/admin/commandes" className="text-sm underline underline-offset-4">Voir toutes les commandes</Link></p>}
      <Panel>{rows.length ? <><div className="cartes"><T head={["Commande", "Client", "Articles", "Total", "Paiement", "Statut", ""]}>{rows.map((o) => <tr key={o.id} className="relative"><td><Link href={`/admin/commandes/${o.id}`} className="font-medium after:absolute after:inset-0">N° {o.id}</Link><span className="block text-sm text-pierre">{fmtDate(o.created_at)}</span></td><td>{o.customer_name}<span className="block text-sm text-pierre">{o.phone} · {o.district || o.address}</span></td><td className="tabular-nums">{o.items}</td><td className="whitespace-nowrap tabular-nums">{formatPrice(o.total)}</td><td><Pill tone={payTone[o.payment_status]}>{PAYMENT_STATUS[o.payment_status as PaymentStatus]}</Pill></td><td><Pill tone={groupTone[groupOf(o.status)]}>{GROUPS[groupOf(o.status)]}</Pill></td><td className="text-right">{groupOf(o.status) === "todo" && <DeliverButton compact id={o.id} name={o.customer_name} total={o.total} needsFee={o.shipping_pending} paid={o.payment_status === "paid"} />}</td></tr>)}</T></div><Pager page={page} pages={Math.ceil(n / N)} total={n} href={href} noun="commande" /></> : all ? <Empty title="Aucune commande ne correspond" text="Changez de période ou de mot recherché." icon="search"><Link className="abtn" href="/admin/commandes">Effacer les filtres</Link></Empty> : <Empty title="Votre première commande arrivera ici" text="Vous pourrez la confirmer, suivre sa livraison et imprimer son reçu." icon="receipt" />}</Panel></>
  );
}
