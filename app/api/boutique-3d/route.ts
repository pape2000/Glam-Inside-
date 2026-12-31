import { EXPOSES } from "@/lib/boutique-3d";
import { dbReady, sql } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { pickProducts } from "@/lib/shop";

/** Le catalogue réel vu par la boutique 3D : lecture seule, promotions comprises. Muet quand la boutique est désactivée. */
export async function GET() {
  if (!(await getSettings()).boutique3d.actif) return Response.json([], { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!dbReady) return Response.json([], { status: 503 });
  const [cards, plus] = await Promise.all([pickProducts({ ids: EXPOSES }), sql<{ id: number; description: string; features: { label: string; value: string }[]; images: string[] }[]>`
    select p.id, p.description, p.features, coalesce((select array_agg(i.media_id::text order by i.position) from product_images i where i.product_id = p.id), '{}') images from products p where p.id = any(${EXPOSES})`]);
  const d = new Map(plus.map((x) => [Number(x.id), x]));
  return Response.json(cards.map((c) => { const x = d.get(Number(c.id)); return { id: c.id, slug: c.slug, nom: c.name, prix: c.price, avant: c.compare_at && c.compare_at > c.price ? c.compare_at : null, dispo: c.available && c.variant_count === 0, desc: x?.description ?? "", infos: (x?.features ?? []).map((f) => [f.label, f.value]), photos: (x?.images ?? []).map((i) => `/media/${i}/1080`) }; }), { headers: { "Cache-Control": "no-store" } });
}
