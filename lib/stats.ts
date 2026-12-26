import "server-only";
import { sql } from "./db";
import { realLive } from "./live";
export const PERIODS = [["jour", "Aujourd'hui"], ["7j", "7 jours"], ["30j", "30 jours"], ["mois", "Mois"], ["annee", "Année"], ["perso", "Personnalisée"]] as const;
export type Range = { key: string; from: Date; to: Date; prevFrom: Date; unit: "hour" | "day" | "month" };
const DAY = 864e5, day0 = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
/** Le Sénégal est à l'heure UTC toute l'année : les journées UTC sont les journées locales. */
export function parseRange(sp: Record<string, string | undefined>, now = new Date()): Range {
  const today = day0(now); let key = sp.periode ?? "30j", from: Date, to = new Date(+today + DAY);
  const parse = (s?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && !Number.isNaN(Date.parse(s!)) ? new Date(`${s}T00:00:00Z`) : null);
  if (key === "jour") from = today; else if (key === "7j") from = new Date(+today - 6 * DAY); else if (key === "mois") from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)); else if (key === "annee") from = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  else if (key === "perso" && parse(sp.du) && parse(sp.au) && parse(sp.du)! <= parse(sp.au)!) { from = parse(sp.du)!; to = new Date(+parse(sp.au)! + DAY); if (+to - +from > 1100 * DAY) from = new Date(+to - 1100 * DAY); }
  else { key = key === "perso" ? "perso" : "30j"; from = new Date(+today - 29 * DAY); }
  const span = +to - +from;
  return { key, from, to, prevFrom: new Date(+from - span), unit: span <= DAY ? "hour" : span <= 92 * DAY ? "day" : "month" };
}
const SOLD = () => sql`status in ('confirmed','preparing','shipped','delivered')`;
async function totals(from: Date, to: Date) {
  const [o] = await sql`select count(*)::int orders, coalesce(sum(total) filter (where ${SOLD()}), 0)::int revenue, count(*) filter (where ${SOLD()})::int sold,
    count(*) filter (where status in ('pending','confirmed','preparing','shipped'))::int todo, coalesce((select sum(i.quantity) from order_items i join orders x on x.id = i.order_id where x.created_at >= ${from} and x.created_at < ${to} and x.status in ('confirmed','preparing','shipped','delivered')), 0)::int pieces,
    coalesce(sum(subtotal) filter (where ${SOLD()}), 0)::int articles, coalesce(sum(discount) filter (where ${SOLD()}), 0)::int remises, coalesce(sum(shipping) filter (where ${SOLD()}), 0)::int livraison, count(*) filter (where status = 'pending')::int attente
    from orders where created_at >= ${from} and created_at < ${to}`;
  const [v] = await sql`select count(*)::int visits, count(distinct visitor_id)::int visitors, count(*) filter (where exists (select 1 from analytics_events e where e.visit_id = v.id and e.type = 'order_placed'))::int buying from visits v where started_at >= ${from} and started_at < ${to}`;
  return { orders: o.orders, revenue: o.revenue, sold: o.sold, todo: o.todo, pieces: o.pieces, articles: o.articles as number, remises: o.remises as number, livraison: o.livraison as number, attente: o.attente as number, visits: v.visits, visitors: v.visitors, buying: v.buying, conversion: v.visits ? v.buying / v.visits : null };
}
export type Totals = Awaited<ReturnType<typeof totals>>;
export type Point = { t: string; revenue: number; orders: number; visitors: number };
export async function overview(r: Range) {
  const unit = r.unit, step = `1 ${unit}`;
  const [cur, prev, live, statuses, cats, top, series, funnel] = await Promise.all([
    totals(r.from, r.to), totals(r.prevFrom, r.from), realLive(),
    sql`select status, count(*)::int n from orders where created_at >= ${r.from} and created_at < ${r.to} group by 1`,
    sql`select coalesce(k.name, 'Sans catégorie') as name, k.slug, sum(i.unit_price * i.quantity)::int as value from order_items i join orders o on o.id = i.order_id
      left join lateral (select coalesce(p.name, c.name) as name, coalesce(p.slug, c.slug) slug from product_categories pc join categories c on c.id = pc.category_id left join categories p on p.id = c.parent_id where pc.product_id = i.product_id order by coalesce(p.position, c.position) limit 1) k on true
      where o.created_at >= ${r.from} and o.created_at < ${r.to} and o.${SOLD()} group by 1, 2 order by 3 desc`,
    sql`select i.product_id id, coalesce(max(p.name), max(i.name)) as name, coalesce((array_agg(p.image_id) filter (where p.image_id is not null))[1], (array_agg(i.media_id) filter (where i.media_id is not null))[1]) image, sum(i.quantity)::int as qty, sum(i.unit_price * i.quantity)::int as value from order_items i join orders o on o.id = i.order_id left join product_cards p on p.id = i.product_id where o.created_at >= ${r.from} and o.created_at < ${r.to} and o.${SOLD()} group by i.product_id, coalesce(i.product_id::text, i.name) order by qty desc, value desc, 2 limit 3`,
    sql`select g.t, coalesce(o.revenue, 0)::int revenue, coalesce(o.n, 0)::int orders, coalesce(v.n, 0)::int visitors
      from generate_series(${r.from}::timestamptz, ${r.to}::timestamptz - interval '1 second', ${step}::interval) g(t)
      left join (select date_trunc(${unit}, created_at at time zone 'UTC') at time zone 'UTC' b, count(*) n, sum(total) filter (where ${SOLD()}) revenue from orders where created_at >= ${r.from} and created_at < ${r.to} group by 1) o on o.b = g.t
      left join (select date_trunc(${unit}, started_at at time zone 'UTC') at time zone 'UTC' b, count(distinct visitor_id) n from visits where started_at >= ${r.from} and started_at < ${r.to} group by 1) v on v.b = g.t order by g.t`,
    // Mêmes visites que le compteur « Visites » : une étape ne peut donc jamais dépasser 100 %.
    sql`select e.type, count(distinct e.visit_id)::int n from analytics_events e join visits v on v.id = e.visit_id where v.started_at >= ${r.from} and v.started_at < ${r.to} group by 1`,
  ]);
  return { cur, prev, live, statuses: statuses.map((s) => ({ status: s.status as string, n: s.n as number })), categories: cats.map((c) => ({ name: c.name as string, slug: c.slug as string | null, value: c.value as number })), top: top.map((t) => ({ id: t.id as number | null, name: t.name as string, image: t.image as string | null, qty: t.qty as number, value: t.value as number, share: cur.articles ? Math.round((t.value / cur.articles) * 100) : 0 })), series: series.map((s) => ({ t: (s.t as Date).toISOString(), revenue: s.revenue, orders: s.orders, visitors: s.visitors })) as Point[], funnel: Object.fromEntries(funnel.map((f) => [f.type, f.n])) as Record<string, number> };
}
export async function setupState() {
  const [r] = await sql`select (select count(*)::int from delivery_zones where active) zones, (select count(*)::int from delivery_zones where active and not on_call) priced, (select count(*)::int from media where storage_key is null) photos, (select count(*)::int from products where status in ('published','sold_out')) products`;
  return r as unknown as { zones: number; priced: number; photos: number; products: number };
}
/** Ce qui attend une action du propriétaire, quelle que soit la période affichée. */
export async function aFaire() {
  const [orders, low, [n]] = await Promise.all([
    sql`select o.id, o.customer_name name, o.phone, o.total, o.created_at, o.status, (select sum(quantity)::int from order_items where order_id = o.id) pieces from orders o where status in ('pending','confirmed','preparing','shipped') order by created_at limit 5`,
    sql`select id, name, stock, image_id from product_cards where status = 'published' and variant_count = 0 and stock between 1 and 2 order by stock, sales_count desc, featured desc, price desc limit 5`,
    sql`select count(*) filter (where stock between 1 and 2 and variant_count = 0)::int low, count(*) filter (where not available)::int out from product_cards where status in ('published','sold_out')`,
  ]);
  return { orders: orders.map((o) => ({ id: o.id as number, name: o.name as string, phone: o.phone as string, total: o.total as number, at: o.created_at as Date, status: o.status as string, pieces: o.pieces as number })), low: low.map((p) => ({ id: p.id as number, name: p.name as string, stock: p.stock as number, image: p.image_id as string | null })), lowCount: n.low as number, out: n.out as number };
}
