import type { Metadata } from "next";
import { ImportForm, PhotoAdopter } from "@/components/admin/import-form";
import { fmtDate, Head, Panel, T } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { storageReady } from "@/lib/media";
export const metadata: Metadata = { title: "Import du catalogue" };
export default async function Page() {
  await requireAdmin(); const [runs, [{ left, total }]] = await Promise.all([sql`select * from import_runs order by id desc limit 10`, sql`select count(*) filter (where storage_key is null)::int as left, count(*)::int total from media`]);
  return <><Head back={{ href: "/admin/produits", label: "Produits" }} title="Import du catalogue" text="Fichier CSV d'Ecwid ou JSON. Chaque ligne est vérifiée avant l'enregistrement." /><div className="grid gap-6 xl:grid-cols-2"><Panel title="Importer un fichier"><ImportForm /></Panel><Panel title="Photographies encore chez Ecwid"><PhotoAdopter left={left} total={total} ready={storageReady()} /></Panel>
    <Panel title="Derniers imports" className="xl:col-span-2"><T head={["Date", "Source", "Créés", "Mis à jour", "Ignorés", "À vérifier"]}>{runs.map((r) => <tr key={r.id}><td>{fmtDate(r.created_at)}</td><td>{r.source}</td><td>{r.report.created}</td><td>{r.report.updated}</td><td>{r.report.skipped}</td><td>{r.report.issues.length ? <details><summary className="underline underline-offset-4">{r.report.issues.length} remarques</summary><ul className="mt-2 max-w-md space-y-1 text-sm">{r.report.issues.map((i: { row: number; name: string; message: string }, k: number) => <li key={k}>Ligne {i.row}, {i.name} : {i.message}</li>)}</ul></details> : "Aucune"}</td></tr>)}</T></Panel></div></>;
}
