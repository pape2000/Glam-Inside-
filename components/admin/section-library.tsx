"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { addSection } from "@/app/admin/actions/site";
import { Icon } from "@/components/ui";
import { SECTION_TYPES, sectionType } from "@/lib/section-types";
import { toast } from "./client";
import { Thumb } from "./section-thumb";
type Row = { id: string; type: string; name: string; enabled: boolean };
/** Choisir un modèle, voir son rendu réel, décider de sa place, puis l'insérer. */
export function SectionLibrary({ rows }: { rows: Row[] }) {
  const router = useRouter(), [type, setType] = useState<string | null>(null), [at, setAt] = useState(rows.length), [mobile, setM] = useState(false), [busy, start] = useTransition(), t = type ? sectionType(type)! : null, top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.closest("dialog")?.scrollTo(0, 0); }, [type]);
  if (!t) return <div ref={top}><p className="mb-5 text-pierre">Choisissez un modèle pour voir son rendu et décider de sa place.</p><ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{SECTION_TYPES.map((x) => <li key={x.type}><button type="button" className="group block w-full rounded-lg text-left" onClick={() => setType(x.type)}><Thumb type={x.type} className="w-full rounded-lg border border-trait transition-colors group-hover:border-noir" /><span className="mt-2 block font-medium">{x.name}</span><span className="block text-sm text-pierre">{x.about}</span></button></li>)}</ul></div>;
  const insert = () => start(async () => { const r = await addSection(t.type, at === 0 ? null : rows[at - 1].id); toast(r); if (r.id) router.push(`/admin/sections/${r.id}`); });
  const slot = (i: number) => at === i ? <li className="flex items-center gap-3 rounded-lg bg-noir px-3 py-2.5 text-sm font-medium text-white"><Icon name="plus" className="size-4" />{t.name}</li> : <li><button type="button" onClick={() => setAt(i)} aria-label={`Placer ${i === 0 ? "en tout premier" : `après ${rows[i - 1].name}`}`} className="group flex h-5 w-full items-center gap-2 text-xs text-pierre"><span className="h-px flex-1 bg-trait group-hover:bg-noir" /><span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">Placer ici</span><span className="h-px flex-1 bg-trait group-hover:bg-noir" /></button></li>;
  return (
    <div ref={top}>
      <button type="button" className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-sm text-pierre hover:text-noir" onClick={() => setType(null)}><Icon name="left" className="size-4" />Tous les modèles</button>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h3 className="font-display text-xl">{t.name}</h3><div role="group" aria-label="Taille de l'aperçu" className="flex gap-1 rounded-lg border border-trait p-1">{([["Ordinateur", false], ["Téléphone", true]] as const).map(([l, m]) => <button key={l} type="button" aria-pressed={mobile === m} onClick={() => setM(m)} className="min-h-9 rounded-md px-3.5 text-sm aria-pressed:bg-noir aria-pressed:text-white">{l}</button>)}</div></div><Live src={`/admin/apercu/modele?type=${t.type}`} mobile={mobile} title={`Aperçu : ${t.name}`} /><p className="mt-3 text-sm text-pierre">Aperçu rempli avec vos produits. Vous écrirez vos textes après l&apos;insertion.</p></div>
        <div className="space-y-6"><div><h3 className="mb-2 font-medium">Composition</h3><p className="text-[.9375rem] text-pierre">{t.about}</p><ul className="mt-2 flex flex-wrap gap-1.5">{t.fields.map((f) => <li key={f.key} className="rounded-full bg-ivoire px-3 py-1 text-[.8125rem]">{f.label}</li>)}</ul></div>
          <div><h3 className="mb-1 font-medium">Emplacement</h3><p className="mb-3 text-sm text-pierre">{at === 0 ? "En tout premier sur la page." : `Juste après « ${rows[at - 1].name} ».`} Cliquez entre deux sections pour changer.</p><ol className="max-h-80 overflow-y-auto">{slot(0)}{rows.map((r, i) => <Pair key={r.id}><li className={`flex items-center gap-3 rounded-lg border border-trait px-2 py-1.5 text-sm ${r.enabled ? "" : "opacity-50"}`}><Thumb type={r.type} className="w-12 flex-none rounded" />{r.name}</li>{slot(i + 1)}</Pair>)}</ol></div>
          <button type="button" className="abtn abtn-p w-full" disabled={busy} onClick={insert}>{busy ? "Insertion…" : "Insérer cette section"}</button></div>
      </div>
    </div>
  );
}
const Pair = ({ children }: { children: React.ReactNode }) => <>{children}</>;
function Live({ src, mobile, title }: { src: string; mobile: boolean; title: string }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(0), [h, setH] = useState(600), base = mobile ? 390 : 1320, k = w ? Math.min(1, (mobile ? Math.min(w, 320) : w) / base) : 0;
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(e.contentRect.width)); o.observe(box.current!); return () => o.disconnect(); }, []);
  return <div ref={box} className="overflow-hidden rounded-lg border border-trait bg-ivoire"><div className="mx-auto overflow-hidden" style={{ width: base * k, height: Math.min(h * k, 560) }}>{k > 0 && <iframe key={`${src}${mobile}`} title={title} src={src} onLoad={(e) => setH(Math.min(2600, e.currentTarget.contentDocument?.body.scrollHeight ?? 600))} style={{ width: base, height: Math.max(h, 400), transform: `scale(${k})`, transformOrigin: "0 0", border: 0, pointerEvents: "none" }} tabIndex={-1} />}</div></div>;
}
