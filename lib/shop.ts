import "server-only";
import { unstable_cache } from "next/cache";
import { dbReady, sql } from "./db";
import { fold, type Feature } from "./catalogue";
import { isEligible, promotionBlocker, unitDiscount, type Promotion, type Zone } from "./pricing";
import { release } from "./settings";

export type Tag = { id: number; name: string; slug: string; tone: string };
export type Card = {
  id: number; slug: string; name: string; kind: string; price: number; compare_at: number | null; available: boolean;
  image_id: string | null; image2_id: string | null; category_ids: number[]; tags: Tag[]; variant_count: number;
};
export type Category = { id: number; parent_id: number | null; name: string; slug: string; description: string; image_id: string | null; image_clear: boolean; count: number; children: Category[] };
export type VariantOption = { typeId: number; type: string; display: string; id: number; name: string; color: string | null };
export type Variant = { id: number; name: string; price: number | null; stock: number | null; options: VariantOption[] };
export type Product = Card & { description: string; features: Feature[]; stock: number | null; sku: string | null; images: { id: string; alt: string }[]; variants: Variant[]; related: Card[]; suggested: Card[]; crumbs: { name: string; slug: string }[] };

const cached = <A extends unknown[], R>(name: string, fn: (...a: A) => Promise<R>) => unstable_cache(fn, [name, release], { tags: ["catalog"], revalidate: 300 });
const cols = () => sql`id, slug, name, kind, price, compare_at, available, image_id, image2_id, category_ids, tags, variant_count`;
const visible = () => sql`status in ('published','sold_out')`;
const newest = () => sql`published_at desc nulls last, case when external_id ~ '^[0-9]{1,18}$' then external_id::bigint end desc nulls last, id desc`;

export async function loadPromotions(where: "automatic" | { code: string }): Promise<Promotion[]> {
  const rows = await sql`
    select p.*, coalesce((select array_agg(product_id) from promotion_products x where x.promotion_id = p.id and not excluded), '{}') inc,
      coalesce((select array_agg(product_id) from promotion_products x where x.promotion_id = p.id and excluded), '{}') exc,
      coalesce((select array_agg(category_id) from promotion_categories x where x.promotion_id = p.id), '{}') cat
    from promotions p where ${where === "automatic" ? sql`code is null and active` : sql`code = ${where.code}`}`;
  return rows.map((r) => ({
    id: r.id, name: r.name, code: r.code, kind: r.kind, value: r.value, uses: r.uses, active: r.active,
    startsAt: r.starts_at?.toISOString() ?? null, endsAt: r.ends_at?.toISOString() ?? null, maxUses: r.max_uses, perCustomer: r.per_customer,
    minAmount: r.min_amount, appliesTo: r.applies_to, productIds: r.inc.map(Number), excludedIds: r.exc.map(Number), categoryIds: r.cat.map(Number),
  }));
}
const autoPromos = unstable_cache(() => loadPromotions("automatic"), ["auto-promos", release], { tags: ["catalog"], revalidate: 60 });

/** Affiche sur les cartes le prix réellement obtenu grâce aux promotions automatiques sans condition de montant. */
async function withPromos<T extends Card>(cards: T[]): Promise<T[]> {
  const promos = (await autoPromos()).filter((p) => p.kind === "percent" && p.minAmount === 0 && !promotionBlocker(p));
  return cards.map((c) => {
    const cats = c.category_ids.map(Number);
    const off = Math.max(0, ...promos.filter((p) => isEligible(p, c.id, cats)).map((p) => unitDiscount(p, c.price)));
    return { ...c, category_ids: cats, price: c.price - off, compare_at: off ? Math.max(c.compare_at ?? 0, c.price) : c.compare_at };
  });
}

export const getCategories = cached("categories", async (): Promise<Category[]> => {
  if (!dbReady) return [];
  // Sans image choisie, on retient une photo nette sur fond clair uni : elle se cadre bien dans tous les formats.
  const rows = await sql<Omit<Category, "children">[]>`
    select k.*, coalesce((m.frame->>'c')::boolean, false) image_clear from (select c.id, c.parent_id, c.name, c.slug, c.description, c.position,
      coalesce(c.image_id, (select p.image_id from product_cards p join media x on x.id = p.image_id where ${visible()} and c.id = any(p.category_ids) order by available desc, coalesce((x.frame->>'c')::boolean, false) desc, x.width >= 700 desc, featured desc, p.price desc, p.id limit 1)) image_id,
      (select count(*)::int from product_cards p where ${visible()} and c.id = any(p.category_ids)) as count
    from categories c where c.active) k left join media m on m.id = k.image_id order by k.position, k.id`;
  const nodes = rows.map((r) => ({ ...r, children: [] as Category[] }));
  const by = new Map(nodes.map((n) => [n.id, n]));
  for (const n of nodes) if (n.parent_id) by.get(n.parent_id)?.children.push(n);
  // Une catégorie vide n'est jamais proposée au visiteur.
  const prune = (l: Category[]): Category[] => l.filter((c) => c.count > 0).map((c) => ({ ...c, children: prune(c.children) }));
  return prune(nodes.filter((n) => !n.parent_id));
});

export type Filters = { category?: string; q?: string; min?: number; max?: number; available?: boolean; kind?: string; tag?: string; sort?: string; promo?: boolean; page?: number };
export const PAGE_SIZE = 24;
export const listProducts = cached("list", async (f: Filters): Promise<{ items: Card[]; total: number; kinds: string[]; tags: Tag[]; maxPrice: number }> => {
  if (!dbReady) return { items: [], total: 0, kinds: [], tags: [], maxPrice: 0 };
  let promoIds: number[] | null = null;
  if (f.promo) {
    const all = await withPromos((await sql<Card[]>`select ${cols()} from product_cards where ${visible()}`).map((r) => ({ ...r })));
    promoIds = all.filter((c) => c.compare_at).map((c) => c.id);
  }
  const words = fold(f.q ?? "").split(/\s+/).filter(Boolean).slice(0, 6).map((w) => `%${w.replace(/[\\%_]/g, "\\$&")}%`);
  const scope = sql`${visible()}
    ${f.category ? sql`and exists (select 1 from categories c where c.slug = ${f.category} and c.active and c.id = any(category_ids))` : sql``}
    ${words.length ? sql`and search_text like all(${words})` : sql``} ${promoIds ? sql`and id = any(${promoIds})` : sql``}`;
  const filter = sql`${scope}
    ${f.min ? sql`and price >= ${f.min}` : sql``} ${f.max ? sql`and price <= ${f.max}` : sql``}
    ${f.available ? sql`and available` : sql``} ${f.kind ? sql`and kind = ${f.kind}` : sql``}
    ${f.tag ? sql`and tags @> ${sql.json([{ slug: f.tag }])}` : sql``}`;
  const order = f.sort === "prix-asc" ? sql`price asc, id` : f.sort === "prix-desc" ? sql`price desc, id` : f.sort === "ventes" ? sql`sales_count desc, available desc, ${newest()}` : f.sort === "nouveautes" ? newest() : sql`available desc, ${newest()}`;
  const [items, [agg]] = await Promise.all([
    sql<Card[]>`select ${cols()} from product_cards where ${filter} order by ${order} limit ${PAGE_SIZE} offset ${((f.page ?? 1) - 1) * PAGE_SIZE}`,
    sql`select (select count(*)::int from product_cards where ${filter}) total,
      (select coalesce(array_agg(distinct kind order by kind) filter (where kind <> ''), '{}') from product_cards where ${scope}) kinds,
      (select coalesce(max(price), 0) from product_cards where ${scope}) max_price,
      (select coalesce(jsonb_agg(distinct t), '[]') from product_cards, jsonb_array_elements(tags) t where ${scope}) tags`,
  ]);
  return { items: await withPromos(items.map((r) => ({ ...r }))), total: agg.total, kinds: agg.kinds, tags: agg.tags, maxPrice: agg.max_price };
});

export type PickOptions = { ids?: number[]; category?: number | null; mode?: "new" | "best" | "promo" | "default"; limit?: number; onlyAvailable?: boolean; exclude?: number[] };
export const pickProducts = cached("pick", async (o: PickOptions): Promise<Card[]> => {
  if (!dbReady) return [];
  const limit = Math.min(o.limit ?? 8, 24);
  if (o.ids?.length) {
    const r = await sql<Card[]>`select ${cols()} from product_cards where ${visible()} and id = any(${o.ids})`;
    return withPromos(o.ids.map((id) => r.find((c) => c.id === id)).filter((c) => !!c).map((c) => ({ ...c! })));
  }
  if (o.mode === "promo") {
    const r = await withPromos((await sql<Card[]>`select ${cols()} from product_cards where ${visible()} and available`).map((c) => ({ ...c })));
    return r.filter((c) => c.compare_at && !o.exclude?.includes(c.id)).sort((a, b) => b.compare_at! / b.price - a.compare_at! / a.price).slice(0, limit);
  }
  const r = await sql<Card[]>`select ${cols()} from product_cards where ${visible()}
    ${o.category ? sql`and ${o.category} = any(category_ids)` : sql``} ${o.onlyAvailable || o.mode === "new" ? sql`and available` : sql``}
    ${o.mode === "best" ? sql`and sales_count > 0` : sql``} ${o.exclude?.length ? sql`and not (id = any(${o.exclude}))` : sql``}
    order by ${o.mode === "best" ? sql`sales_count desc, id` : o.mode === "new" ? newest() : sql`featured desc, available desc, ${newest()}`} limit ${limit}`;
  return withPromos(r.map((c) => ({ ...c })));
});

export const getProduct = cached("product", async (slug: string): Promise<Product | null> => {
  if (!dbReady) return null;
  const [p] = await sql<(Card & { description: string; features: Feature[]; stock: number | null; sku: string | null })[]>`
    select c.*, p.description, p.features, p.sku from product_cards c join products p using (id) where c.slug = ${slug} and c.status in ('published','sold_out')`;
  if (!p) return null;
  const [images, variants, crumbs, near] = await Promise.all([
    sql<{ id: string; alt: string }[]>`select m.id, m.alt from product_images i join media m on m.id = i.media_id where i.product_id = ${p.id} order by i.position`,
    sql<Variant[]>`select id, name, price, stock, coalesce((select jsonb_agg(jsonb_build_object('typeId', t.id, 'type', t.name, 'display', t.display, 'id', o.id, 'name', o.name, 'color', o.color, 'pos', o.position) order by t.position, t.id) from variant_values x join option_values o on o.id = x.value_id join option_types t on t.id = o.type_id where x.variant_id = v.id), '[]') as options from product_variants v where product_id = ${p.id} and active order by position, id`,
    sql<{ name: string; slug: string }[]>`select name, slug from categories where active and id = any(${p.category_ids}) order by parent_id nulls first, position limit 2`,
    sql<Card[]>`select ${cols()} from product_cards where ${visible()} and available and id <> ${p.id} and category_ids && ${p.category_ids}::bigint[]
      order by (select count(*) from unnest(category_ids) x where x = any(${p.category_ids}::bigint[])) desc, abs(price - ${p.price}), id limit 4`,
  ]);
  const suggested = await sql<Card[]>`select ${cols()} from product_cards where ${visible()} and available and kind <> ${p.kind} and kind <> '' order by featured desc, sales_count desc, md5(id::text || ${p.slug}) limit 4`;
  const [main] = await withPromos([{ ...p }]);
  return { ...main, stock: p.stock, images: [...images], variants: [...variants], crumbs: [...crumbs], related: await withPromos(near.map((c) => ({ ...c }))), suggested: await withPromos(suggested.map((c) => ({ ...c }))) };
});

export const getZones = unstable_cache(async (): Promise<Zone[]> => {
  if (!dbReady) return [];
  return (await sql`select id, name, areas, fee, free_from, delay, on_call from delivery_zones where active order by position, id`)
    .map((z) => ({ id: z.id, name: z.name, areas: z.areas, fee: z.fee, freeFrom: z.free_from, delay: z.delay, onCall: z.on_call }));
}, ["zones", release], { tags: ["catalog"], revalidate: 300 });

export const getPublishedSections = unstable_cache(async () => {
  if (!dbReady) return [];
  const [r] = await sql`select snapshot from section_publications order by id desc limit 1`;
  return (r?.snapshot ?? []) as { id: string; type: string; name: string; content: Record<string, unknown>; enabled: boolean }[];
}, ["sections", release], { tags: ["site"], revalidate: 3600 });
