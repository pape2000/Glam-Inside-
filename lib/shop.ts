import "server-only";
import { unstable_cache } from "next/cache";
import { createHash } from "node:crypto";
import { dbReady, partager, sql } from "./db";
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

const cached = <A extends unknown[], R>(name: string, fn: (...a: A) => Promise<R>) => unstable_cache((...a: A) => partager(`${name}:${JSON.stringify(a)}`, () => fn(...a)), [name, release], { tags: ["catalog"], revalidate: 300 });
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
const autoPromos = unstable_cache(() => partager("auto-promos", () => loadPromotions("automatic")), ["auto-promos", release], { tags: ["catalog"], revalidate: 60 });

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
  const rows = await sql<(Omit<Category, "children"> & { picks: { id: string; c: boolean }[] })[]>`
    select c.id, c.parent_id, c.name, c.slug, c.description, c.image_id, coalesce((m.frame->>'c')::boolean, false) image_clear,
      (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'c', t.c) order by t.r), '[]') from (select x.id, coalesce((x.frame->>'c')::boolean, false) c, row_number() over (order by available desc, coalesce((x.frame->>'c')::boolean, false) desc, x.width >= 700 desc, featured desc, p.price desc, p.id) r
        from product_cards p join media x on x.id = p.image_id where ${visible()} and c.id = any(p.category_ids) order by r limit 12) t) picks,
      (select count(*)::int from product_cards p where ${visible()} and c.id = any(p.category_ids)) as count
    from categories c left join media m on m.id = c.image_id where c.active order by c.position, c.id`;
  // Les catégories principales choisissent d'abord ; un rayon ne reprend pas une photo déjà montrée.
  const used = new Set<string>(rows.flatMap((r) => (r.image_id ? [r.image_id] : [])));
  for (const r of [...rows.filter((x) => !x.parent_id), ...rows.filter((x) => x.parent_id)]) if (!r.image_id) { const p = (r.parent_id ? r.picks.find((x) => !used.has(x.id)) : null) ?? r.picks[0]; if (p) { r.image_id = p.id; r.image_clear = p.c; used.add(p.id); } }
  const nodes = rows.map((r) => ({ ...r, picks: undefined, children: [] as Category[] }));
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
    ${o.mode === "best" ? sql`and sales_count > 0 and available` : sql``} ${o.mode !== "best" && o.exclude?.length ? sql`and not (id = any(${o.exclude}))` : sql``}
    order by ${o.mode === "best" ? sql`sales_count desc, id` : o.mode === "new" ? newest() : sql`featured desc, available desc, ${newest()}`} limit ${limit}`;
  // Trois ventes au moins, mais pas encore quatre : la place libre revient au produit le plus consulté des visiteurs, puis à une pièce vedette.
  const place = Math.min(limit, 4) - r.length;
  if (o.mode === "best" && r.length >= 3 && place > 0) r.push(...await sql<Card[]>`select ${cols()} from product_cards left join (
      select e.product_id pid, count(distinct v.visitor_id) n, count(*) filter (where e.type = 'add_to_cart') a, count(*) t from analytics_events e join visits v on v.id = e.visit_id
      where e.product_id is not null and e.type in ('view_product','add_to_cart') and e.created_at > now() - interval '90 days' group by 1) x on x.pid = id
    where ${visible()} and available and not (id = any(${[...r.map((c) => c.id), ...(o.exclude ?? [])]}::bigint[])) order by n desc nulls last, a desc nulls last, t desc nulls last, featured desc, id limit ${place}`);
  return withPromos(r.map((c) => ({ ...c })));
});

type Deck = Card & { featured: boolean; sales_count: number };
/** Tout le catalogue disponible, lu une fois puis partagé : les suggestions d'une fiche ne parcourent plus la base à chaque page. */
const deck = cached("deck", async (): Promise<Deck[]> => (dbReady ? [...await sql<Deck[]>`select ${cols()}, featured, sales_count from product_cards where ${visible()} and available`] : []));
type Fiche = Omit<Product, "related" | "suggested">;
/** Les fiches sont lues par seizièmes du catalogue, en une seule requête : parcourir tout le site coûte seize lectures, et non plus quatre par page. */
const fiches = cached("fiches", async (part: string): Promise<Record<string, Fiche>> => {
  if (!dbReady) return {};
  const rows = await sql<Fiche[]>`
    select c.*, p.description, p.features, p.sku,
      coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'alt', m.alt) order by i.position) from product_images i join media m on m.id = i.media_id where i.product_id = c.id), '[]') images,
      coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'price', v.price, 'stock', v.stock, 'options', coalesce((select jsonb_agg(jsonb_build_object('typeId', t.id, 'type', t.name, 'display', t.display, 'id', o.id, 'name', o.name, 'color', o.color, 'pos', o.position) order by t.position, t.id) from variant_values x join option_values o on o.id = x.value_id join option_types t on t.id = o.type_id where x.variant_id = v.id), '[]')) order by v.position, v.id) from product_variants v where v.product_id = c.id and v.active), '[]') variants,
      coalesce((select jsonb_agg(jsonb_build_object('name', k.name, 'slug', k.slug) order by k.parent_id nulls first, k.position) from (select name, slug, parent_id, position from categories where active and id = any(c.category_ids) order by parent_id nulls first, position limit 2) k), '[]') crumbs
    from product_cards c join products p using (id) where c.status in ('published','sold_out') and left(md5(c.slug), 1) = ${part}`;
  return Object.fromEntries(rows.map((r) => [r.slug, r]));
});
const md5 = (s: string) => createHash("md5").update(s).digest("hex");
export async function getProduct(slug: string): Promise<Product | null> {
  const [part, all] = await Promise.all([fiches(md5(slug)[0]), deck()]), p = Object.hasOwn(part, slug) ? part[slug] : null; if (!p) return null;
  const own = new Set(p.category_ids.map(Number)), common = (c: Card) => c.category_ids.filter((x) => own.has(Number(x))).length, bare = ({ featured: _f, sales_count: _s, ...c }: Deck): Card => c;
  const near = all.filter((c) => Number(c.id) !== Number(p.id)).map((c) => ({ c, n: common(c), d: Math.abs(c.price - p.price) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || a.d - b.d || a.c.id - b.c.id).slice(0, 4).map((x) => bare(x.c));
  const suggested = all.filter((c) => c.kind !== p.kind && c.kind !== "").map((c) => ({ c, f: Number(c.featured), s: Number(c.sales_count), h: md5(`${c.id}${slug}`) })).sort((a, b) => b.f - a.f || b.s - a.s || (a.h < b.h ? -1 : 1)).slice(0, 4).map((x) => bare(x.c));
  const [main] = await withPromos([p]);
  return { ...main, related: await withPromos(near), suggested: await withPromos(suggested) };
}

export const getZones = unstable_cache(async (): Promise<Zone[]> => {
  if (!dbReady) return [];
  return (await partager("zones", () => sql`select id, name, areas, fee, free_from, delay, on_call from delivery_zones where active order by position, id`.then((r) => [...r])))
    .map((z) => ({ id: z.id, name: z.name, areas: z.areas, fee: z.fee, freeFrom: z.free_from, delay: z.delay, onCall: z.on_call }));
}, ["zones", release], { tags: ["catalog"], revalidate: 300 });

export const getPublishedSections = unstable_cache(async () => {
  if (!dbReady) return [];
  const [r] = await partager("sections", () => sql`select snapshot from section_publications order by id desc limit 1`.then((x) => [...x]));
  return (r?.snapshot ?? []) as { id: string; type: string; name: string; content: Record<string, unknown>; enabled: boolean }[];
}, ["sections", release], { tags: ["site"], revalidate: 3600 });
/** Photographies sur fond clair uni : elles se fondent dans la teinte du panneau, les autres le remplissent. */
export const clearPhotos = cached("clear", async (ids: string[]): Promise<string[]> => (dbReady && ids.length ? (await sql`select id from media where id = any(${ids}::uuid[]) and coalesce((frame->>'c')::boolean, false)`).map((r) => r.id as string) : []));
