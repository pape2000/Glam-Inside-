import type { Metadata } from "next";
import { RenderSection } from "@/components/shop/sections";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { Section } from "@/lib/section-types";
export const metadata: Metadata = { title: "Aperçu du brouillon" };
export default async function Page({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  await requireAdmin(); const { section } = await searchParams, one = /^[0-9a-f-]{36}$/.test(section ?? "") ? section! : null;
  const rows = await sql<Section[]>`select id, type, name, content, enabled from sections where ${one ? sql`id = ${one}` : sql`enabled`} order by position, id`;
  return <>{!one && <p className="sticky top-0 z-40 bg-or-clair px-4 py-2.5 text-center text-sm">Aperçu du brouillon. Vos clients voient encore la version publiée.</p>}<main>{rows.map((s) => <div key={s.id} id={`s-${s.id}`}><RenderSection s={s} preview /></div>)}</main></>;
}
