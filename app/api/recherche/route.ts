import { fold } from "@/lib/catalogue";
import { dbReady } from "@/lib/db";
import { getCategories, listProducts } from "@/lib/shop";
/** Suggestions pendant la frappe : catégories dont le nom correspond, puis six produits. */
export async function GET(req: Request) {
  const q = fold((new URL(req.url).searchParams.get("q") ?? "").slice(0, 60)).trim().replace(/\s+/g, " ");
  if (!dbReady || q.length < 2) return Response.json({ items: [], cats: [], total: 0 });
  const [r, cats] = await Promise.all([listProducts({ q }), getCategories()]);
  return Response.json({
    total: r.total, items: r.items.slice(0, 6).map((p) => ({ name: p.name, slug: p.slug, kind: p.kind, price: p.price, compareAt: p.compare_at, image: p.image_id, available: p.available })),
    cats: cats.flatMap((c) => [c, ...c.children]).filter((c) => fold(c.name).includes(q)).slice(0, 4).map((c) => ({ name: c.name, slug: c.slug, count: c.count })),
  }, { headers: { "Cache-Control": "public, max-age=30, s-maxage=120, stale-while-revalidate=300" } });
}
