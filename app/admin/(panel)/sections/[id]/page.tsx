import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionEditor } from "@/components/admin/section-editor";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sectionType } from "@/lib/section-types";
export const metadata: Metadata = { title: "Modifier une section" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin(); const { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [s] = await sql`select id, type, name, content, enabled from sections where id = ${id}`; if (!s || !sectionType(s.type)) notFound();
  const cats = await sql`select c.id, c.name, c.parent_id from categories c left join categories p on p.id = c.parent_id order by coalesce(p.position, c.position), c.parent_id nulls first, c.position`, subs = s.type === "newsletter" ? await sql`select email, created_at from newsletter_subscribers order by created_at desc` : null;
  return <SectionEditor s={{ id: s.id, type: s.type, name: s.name, content: s.content, enabled: s.enabled }} cats={cats.map((c) => ({ id: c.id, label: c.name, sub: !!c.parent_id }))} subscribers={subs?.map((x) => ({ email: x.email, date: x.created_at.toISOString().slice(0, 10) })) ?? null} />;
}
