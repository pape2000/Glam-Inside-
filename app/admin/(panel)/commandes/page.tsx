import type { Metadata } from "next";
import Link from "next/link";
import { AutoFilter } from "@/components/admin/client";
import { Empty, fmtDate, Head, orderTone, Pager, Panel, payTone, Pill, T } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ORDER_STATUS, PAYMENT_STATUS, type OrderStatus, type PaymentStatus } from "@/lib/order-status";
import { formatPrice, phoneKey } from "@/lib/pricing";
export const metadata: Metadata = { title: "Commandes" };
const N = 25, day = (s?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && !Number.isNaN(Date.parse(s!)) ? s! : null);
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin(); const sp = await searchParams, page = Math.max(1, Math.min(9999, Number(sp.page) || 1)), q = (sp.q ?? "").trim().slice(0, 80), du = day(sp.du), au = day(sp.au), st = Object.hasOwn(ORDER_STATUS, sp.statut ?? "") ? sp.statut : null, pk = phoneKey(q);
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`, id = /^\d{1,9}$/.test(q) ? Number(q) : -1;
  const w = sql`true ${st ? sql`and status = ${st}` : sql``} ${du ? sql`and created_at >= ${du}::date` : sql``} ${au ? sql`and created_at < ${au}::date + 1` : sql``} ${q ? sql`and (id = ${id} or customer_name ilike ${like} or district ilike ${like} ${pk.length >= 4 ? sql`or phone_key like ${`%${pk}%`}` : sql``})` : sql``}`;
  const [rows, [{ n }], [{ all }]] = await Promise.all([sql`select o.*, (select sum(quantity)::int from order_items where order_id = o.id) items from orders o where ${w} order by id desc limit ${N} offset ${(page - 1) * N}`, sql`select count(*)::int n from orders where ${w}`, sql`select count(*)::int as all from orders`]);
  const href = (p: number) => `/admin/commandes?${new URLSearchParams({ ...sp, page: String(p) })}`;
  return (
    <><Head title="Commandes" text="Confirmez, préparez, expédiez : chaque étape est conservée dans l'historique." />
      <AutoFilter className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.6fr_1fr_auto_auto]"><input type="search" name="q" defaultValue={q} placeholder="Numéro, nom, téléphone ou quartier" aria-label="Rechercher une commande" className="champ" /><select name="statut" defaultValue={st ?? ""} aria-label="Statut" className="champ"><option value="">Tous les statuts</option>{Object.entries(ORDER_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><label className="flex items-center gap-2 text-sm text-pierre">Du<input type="date" name="du" defaultValue={du ?? ""} className="champ" /></label><label className="flex items-center gap-2 text-sm text-pierre">au<input type="date" name="au" defaultValue={au ?? ""} className="champ" /></label></AutoFilter>
      <Panel>{rows.length ? <><T head={["Commande", "Client", "Articles", "Total", "Paiement", "Statut"]}>{rows.map((o) => <tr key={o.id} className="relative"><td><Link href={`/admin/commandes/${o.id}`} className="font-medium after:absolute after:inset-0">N° {o.id}</Link><span className="block text-sm text-pierre">{fmtDate(o.created_at)}</span></td><td>{o.customer_name}<span className="block text-sm text-pierre">{o.phone} · {o.district}</span></td><td className="tabular-nums">{o.items}</td><td className="whitespace-nowrap tabular-nums">{formatPrice(o.total)}</td><td><Pill tone={payTone[o.payment_status]}>{PAYMENT_STATUS[o.payment_status as PaymentStatus]}</Pill></td><td><Pill tone={orderTone[o.status]}>{ORDER_STATUS[o.status as OrderStatus]}</Pill></td></tr>)}</T><Pager page={page} pages={Math.ceil(n / N)} total={n} href={href} noun="commande" /></> : all ? <Empty title="Aucune commande ne correspond" text="Changez de statut, de période ou de mot recherché." icon="search"><Link className="abtn" href="/admin/commandes">Effacer les filtres</Link></Empty> : <Empty title="Votre première commande arrivera ici" text="Vous pourrez la confirmer, suivre sa livraison et imprimer son reçu." icon="receipt" />}</Panel></>
  );
}
