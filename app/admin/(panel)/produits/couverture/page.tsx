import type { Metadata } from "next";
import Link from "next/link";
import { CoverEditor, type Clip } from "@/components/admin/cover-editor";
import { Head, Info } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { cleanCover } from "@/lib/cover";
import { sql } from "@/lib/db";
export const metadata: Metadata = { title: "Couverture et vidéos" };
export default async function Page() {
  await requireAdmin();
  const [rows, clips, [p]] = await Promise.all([sql`select key, value, updated_at from settings where key in ('cover', 'cover_draft', 'cover_previous')`, sql`select id, name, bytes, width, height, duration from videos order by created_at desc`, sql`select snapshot from section_publications order by id desc limit 1`]);
  const at = (k: string) => rows.find((r) => r.key === k)?.value, live = cleanCover(at("cover")), draft = at("cover_draft");
  const hero = ((p?.snapshot ?? []) as { id: string; type: string; enabled: boolean; content: { image?: string | null } }[]).find((s) => s.type === "hero" && s.enabled);
  return <><Head title="Couverture et vidéos" text="Deux vidéos distinctes : l'une pour les ordinateurs, l'autre pour les téléphones. Rien ne change sur la boutique avant la publication." />
    {!hero ? <div className="mb-6"><Info tone="alerte">La section « Grande bannière » est désactivée ou absente. <Link href="/admin/sections" className="underline">Réactivez-la dans Sections</Link> pour afficher la couverture.</Info></div> : hero.content.image && <div className="mb-6"><Info tone="alerte">Une image fixe est choisie dans la section « Grande bannière » et remplace la vidéo. <Link href={`/admin/sections/${hero.id}`} className="underline">Retirez-la</Link> pour afficher la couverture vidéo.</Info></div>}
    <CoverEditor live={live} initial={draft ? cleanCover(draft) : live} hasDraft={!!draft} hasPrevious={!!at("cover_previous")} clips={clips.map((c) => ({ ...c })) as unknown as Clip[]} heroId={hero?.id ?? null} /></>;
}
