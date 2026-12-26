import type { Metadata } from "next";
import { MotionRoot } from "@/components/shop/motion";
import { RenderHome } from "@/components/shop/sections";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import type { Section } from "@/lib/section-types";
export const metadata: Metadata = { title: "Aperçu du brouillon" };
export default async function Page({ searchParams }: { searchParams: Promise<{ section?: string; vitesse?: string }> }) {
  await requireAdmin(); const { section, vitesse } = await searchParams, { motion } = await getSettings(), one = /^[0-9a-f-]{36}$/.test(section ?? "") ? section! : null;
  const rows = await sql<Section[]>`select id, type, name, content, enabled from sections where ${one ? sql`id = ${one}` : sql`enabled`} order by position, id`;
  return <MotionRoot value={motion} live={!!vitesse}>{!one && !vitesse && <p className="sticky top-0 z-40 bg-or-clair px-4 py-2.5 text-center text-sm">Aperçu du brouillon. Vos clients voient encore la version publiée.</p>}<main><RenderHome sections={rows} preview /></main></MotionRoot>;
}
