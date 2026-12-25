import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PromotionForm } from "@/components/admin/promotion-form";
import { Head } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
export const metadata: Metadata = { title: "Promotion" };
const local = (d: Date | null) => (d ? d.toISOString().slice(0, 16) : "");
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin(); const { id } = await params, neu = id === "nouvelle"; if (!neu && !/^\d{1,15}$/.test(id)) notFound();
  const cats = await sql`select c.id, c.name, c.parent_id from categories c left join categories p on p.id = c.parent_id order by coalesce(p.position, c.position), c.parent_id nulls first, c.position`, [p] = neu ? [] : await sql`select * from promotions where id = ${id}`; if (!neu && !p) notFound();
  const [pp, pc] = neu ? [[], []] : await Promise.all([sql`select product_id, excluded from promotion_products where promotion_id = ${id}`, sql`select category_id from promotion_categories where promotion_id = ${id}`]);
  return <><Head back={{ href: "/admin/promotions", label: "Codes promotionnels" }} title={neu ? "Nouvelle promotion" : p.code ?? p.name} /><PromotionForm cats={cats.map((c) => ({ id: c.id, label: c.name, sub: !!c.parent_id }))} p={p ? { id: p.id, name: p.name, code: p.code, note: p.note, kind: p.kind, value: p.value, starts_at: local(p.starts_at), ends_at: local(p.ends_at), max_uses: p.max_uses, per_customer: p.per_customer, min_amount: p.min_amount, applies_to: p.applies_to, active: p.active, include: pp.filter((x) => !x.excluded).map((x) => x.product_id), exclude: pp.filter((x) => x.excluded).map((x) => x.product_id), categories: pc.map((x) => x.category_id) } : null} /></>;
}
