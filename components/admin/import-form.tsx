"use client";
import { startTransition, useActionState, useRef, useState } from "react";
import { adoptPhotos, importAction } from "@/app/admin/actions/catalog";
import type { ImportReport } from "@/lib/import-catalogue";
import type { Result } from "@/lib/action";
import { toast } from "./client";
import { Info } from "./ui";
type S = Result & { report?: ImportReport; preview?: boolean };
export function ImportForm() {
  const [s, run, busy] = useActionState(importAction, {} as S), form = useRef<HTMLFormElement>(null), [checked, setChecked] = useState<string | null>(null), [file, setFile] = useState("");
  const go = (step: string) => { const f = new FormData(form.current!); f.set("step", step); setChecked(step === "check" ? file : null); startTransition(() => run(f)); };
  const r = s.report;
  return (
    <form ref={form} onSubmit={(e) => { e.preventDefault(); go("check"); }} className="space-y-5"><div><label className="etiq" htmlFor="file">Fichier CSV ou JSON</label><input id="file" type="file" name="file" accept=".csv,.json,text/csv,application/json" required className="champ" onChange={(e) => { setFile(e.target.value); setChecked(null); }} /></div>
      <fieldset><legend className="etiq">Produits déjà présents</legend><label className="flex min-h-10 items-center gap-3"><input type="radio" name="mode" value="skip" defaultChecked className="size-4.5 accent-noir" />Ne pas y toucher</label><label className="flex min-h-10 items-center gap-3"><input type="radio" name="mode" value="update" className="size-4.5 accent-noir" />Mettre à jour prix et stock</label></fieldset>
      <div className="flex flex-wrap gap-3"><button className="abtn" disabled={busy}>{busy ? "Lecture…" : "Vérifier le fichier"}</button><button type="button" className="abtn abtn-p" disabled={busy || !s.preview || !!s.error || checked !== file || !file} onClick={() => go("import")}>Importer</button></div>
      <div role="status">{s.error && <Info tone="alerte">{s.error}</Info>}{r && !s.error && <div className="rounded-lg bg-ivoire p-5"><p className="font-medium">{s.preview ? "Ce qui sera fait" : "Rapport d'import"}</p><p className="mt-1">{r.rows} lignes lues : {r.created} à créer, {r.updated} à mettre à jour, {r.skipped} déjà présents.</p>{r.issues.length > 0 && <ul className="mt-3 max-h-60 space-y-1 overflow-y-auto text-sm">{r.issues.map((i, k) => <li key={k}><strong className={`font-medium ${i.level === "error" ? "text-alerte" : ""}`}>Ligne {i.row}, {i.name}</strong> : {i.message}</li>)}</ul>}</div>}</div></form>
  );
}
export function PhotoAdopter({ left, total, ready }: { left: number; total: number; ready: boolean }) {
  const [n, set] = useState(left), [on, setOn] = useState(false), stop = useRef(false);
  const run = async () => { setOn(true); stop.current = false; let stuck = 0; while (!stop.current) { const r = await adoptPhotos().catch((): Result & { left?: number; failed?: number } => ({ error: "Connexion interrompue." })); if (r.error) { toast(r); break; } set(r.left ?? 0); if (!r.left) { toast({ ok: "Toutes les photographies sont chez vous." }); break; } stuck = (r.failed ?? 0) >= 12 || r.failed === r.left ? stuck + 1 : 0; if (stuck >= 3) { toast({ error: `${r.left} photographies ne répondent plus chez Ecwid.` }); break; } } setOn(false); };
  if (!left && !n) return <p>Toutes les photographies sont dans votre propre stockage.</p>;
  return <div className="space-y-5"><p>{n} photographies sur {total} dépendent encore des serveurs d&apos;Ecwid. Elles s&apos;affichent normalement, mais disparaîtraient si vous résiliiez votre abonnement.</p><div className="h-2.5 rounded-full bg-ivoire" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={total - n}><div className="h-full rounded-full bg-or transition-[width]" style={{ width: `${((total - n) / total) * 100}%` }} /></div>{ready ? <button className="abtn abtn-p" onClick={on ? () => { stop.current = true; } : run}>{on ? "Mettre en pause" : "Rapatrier les photographies"}</button> : <Info tone="alerte">Le stockage n&apos;est pas configuré : ajoutez SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sur Vercel.</Info>}</div>;
}
