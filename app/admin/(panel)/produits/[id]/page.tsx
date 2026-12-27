import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import { Head, Pill, prodStatus } from "@/components/admin/ui";
import { Icon } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { storageReady } from "@/lib/media";
import { emplacements } from "@/lib/classement";
import { getPublishedSections } from "@/lib/shop";
import { readSettings } from "@/lib/settings";
export const metadata: Metadata = { title: "Fiche produit" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin(); const { id } = await params, neu = id === "nouveau"; if (!neu && !/^\d{1,15}$/.test(id)) notFound();
  const [cats, tags, kinds, options] = await Promise.all([sql`select c.id, c.name, c.parent_id from categories c left join categories p on p.id = c.parent_id order by coalesce(p.position, c.position), c.parent_id nulls first, c.position`, sql`select id, name, tone from tags order by position, id`, sql`select distinct kind from products where kind <> '' order by 1`, sql`select t.id, t.name, t.display, coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'color', v.color) order by v.position, v.id) from option_values v where v.type_id = t.id), '[]') as values from option_types t order by t.position, t.id`]);
  const [sections, { placements }] = await Promise.all([getPublishedSections(), readSettings()]), places = emplacements(sections);
  const [p] = neu ? [] : await sql`select * from products where id = ${id}`; if (!neu && !p) notFound();
  const [images, variants, pc, pt] = neu ? [[], [], [], []] : await Promise.all([sql`select m.id, m.alt from product_images i join media m on m.id = i.media_id where product_id = ${id} order by i.position`, sql`select id, name, price, stock, sku, active, coalesce((select array_agg(value_id) from variant_values where variant_id = product_variants.id), '{}') vals from product_variants where product_id = ${id} order by position, id`, sql`select category_id from product_categories where product_id = ${id}`, sql`select tag_id from product_tags where product_id = ${id}`]);
  return (
    <><Head back={{ href: "/admin/produits", label: "Produits" }} title={neu ? "Nouveau produit" : <span className="flex flex-wrap items-center gap-4">{p.name} <Pill tone={prodStatus[p.status][1]}>{prodStatus[p.status][0]}</Pill></span>}>{p && ["published", "sold_out"].includes(p.status) && <a className="abtn" target="_blank" href={`/produit/${p.slug}`}><Icon name="eye" />Voir sur la boutique</a>}</Head>
      <ProductForm places={places} key={p?.updated_at?.toISOString() ?? "n"} storage={storageReady()} options={options.map((t) => ({ id: t.id, name: t.name, display: t.display, values: t.values }))} kinds={kinds.map((k) => k.kind)} cats={cats.map((c) => ({ id: c.id, label: c.name, parent: c.parent_id }))} tags={tags.map((t) => ({ id: t.id, label: t.name, tone: t.tone }))}
        p={p ? { id: p.id, name: p.name, slug: p.slug, kind: p.kind, description: p.description, features: p.features, price: p.compare_at ?? p.price, promo: p.compare_at ? p.price : null, stock: p.stock, status: p.status, featured: p.featured, images: images.map((i) => ({ id: i.id, alt: i.alt })), variants: variants.map((v) => ({ id: v.id, name: v.name, price: v.price ?? "", stock: v.stock ?? "", sku: v.sku ?? "", active: v.active, values: v.vals.map(Number) })), categories: pc.map((c) => c.category_id), tags: pt.map((t) => t.tag_id), sections: Object.keys(placements).filter((k) => placements[k].includes(p.id)) } : null} /></>
  );
}
