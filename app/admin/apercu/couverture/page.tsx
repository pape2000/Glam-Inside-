import type { Metadata } from "next";
import { RenderSection } from "@/components/shop/sections";
import { requireAdmin } from "@/lib/auth";
import { cleanCover } from "@/lib/cover";
import { sql } from "@/lib/db";
import type { Section } from "@/lib/section-types";
export const metadata: Metadata = { title: "Aperçu de la couverture" };
/** Rendu réel de la couverture, affiché dans les cadres de vérification du gestionnaire. */
export default async function Page({ searchParams }: { searchParams: Promise<{ version?: string }> }) {
  await requireAdmin(); const live = (await searchParams).version === "en-ligne";
  const rows = await sql`select key, value from settings where key in ('cover', 'cover_draft', 'brand')`, at = (k: string) => rows.find((r) => r.key === k)?.value, cover = cleanCover(live ? at("cover") : at("cover_draft") ?? at("cover"));
  const [p] = await sql`select snapshot from section_publications order by id desc limit 1`, hero = ((p?.snapshot ?? []) as Section[]).find((s) => s.type === "hero" && s.enabled);
  return <main className="min-h-dvh bg-blanc"><div className="bg-noir py-2.5 text-center text-[.8125rem] text-champagne">{(at("brand") as { announcement?: string })?.announcement}</div><div className="grid h-[4.75rem] place-items-center border-b border-trait"><img src="/brand/mark.png" alt="" width={259} height={182} className="h-12 w-auto" /></div>{hero ? <RenderSection s={hero} cover={cover} /> : <p className="p-10 text-center">Aucune section « Grande bannière » n&apos;est publiée.</p>}</main>;
}
