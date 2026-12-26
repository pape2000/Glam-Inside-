"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveMotion } from "@/app/admin/actions/site";
import { Icon } from "@/components/ui";
import type { Result } from "@/lib/action";
import { cleanMotion, LIMITS, PRESETS, type Motion, type MotionKey } from "@/lib/motion";
import { toast } from "./client";
import { Info, Panel, Pill } from "./ui";

const sec = (ms: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(ms / 1000)} s`;
const same = (a: Motion, b: Motion) => JSON.stringify(cleanMotion(a)) === JSON.stringify(cleanMotion(b));
type Lieu = { id: string; label: string };
/** Réglage des vitesses. L'aperçu est la vraie page d'accueil : elle reçoit chaque changement aussitôt, vos clients rien avant la publication. */
export function MotionForm({ live, lieux }: { live: Motion; lieux: Lieu[] }) {
  const [m, set] = useState(live), [tel, setTel] = useState(false), [ici, setIci] = useState(lieux[0]?.id ?? ""), [busy, start] = useTransition(), router = useRouter();
  const box = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null), last = useRef(m), [k, setK] = useState(0), [w, h] = tel ? [390, 780] : [1440, 860];
  const dirty = !same(m, live), dire = (x: object) => frame.current?.contentWindow?.postMessage({ type: "gi-vitesse", ...x }, location.origin);
  useEffect(() => { last.current = m; dire({ motion: m }); }, [m]);
  useEffect(() => { const o = new ResizeObserver(([e]) => setK(Math.min(1, e.contentRect.width / w))); o.observe(box.current!); return () => o.disconnect(); }, [w]);
  // Le cadre signale qu'il est prêt : il reçoit alors les réglages en cours et la section à montrer.
  useEffect(() => { const f = (e: MessageEvent) => { if (e.origin === location.origin && e.source === frame.current?.contentWindow && e.data?.type === "gi-pret") { dire({ motion: last.current }); setTimeout(() => dire({ aller: ici }), 350); } }; addEventListener("message", f); return () => removeEventListener("message", f); }, [ici]);
  const voir = (id: string) => { setIci(id); dire({ aller: id }); };
  const publier = () => start(async () => { const r = await saveMotion(m).catch((): Result => ({ error: "Connexion interrompue. Vérifiez votre réseau, puis réessayez." })); toast(r); if (r.ok) router.refresh(); });
  const Reglage = ({ n }: { n: MotionKey }) => { const l = LIMITS[n], lent = n === "interval"; return (
    <div><div className="flex items-baseline justify-between gap-4"><label htmlFor={`m-${n}`} className="font-medium">{l.label}</label><output htmlFor={`m-${n}`} className="flex-none font-display text-xl tabular-nums">{sec(m[n])}</output></div>
      <input id={`m-${n}`} type="range" min={l.min} max={l.max} step={l.step} value={m[n]} disabled={lent && !m.auto} aria-describedby={`h-${n}`} aria-valuetext={sec(m[n])} onChange={(e) => set({ ...m, [n]: Number(e.target.value) })} className="mt-1 h-9 w-full accent-noir disabled:opacity-40" />
      <div className="flex justify-between text-[.8125rem] text-pierre" aria-hidden="true"><span>{lent ? "Plus court" : "Plus rapide"}</span><span>{lent ? "Plus long" : "Plus lent"}</span></div><p id={`h-${n}`} className="mt-1 text-sm text-pierre">{l.hint}</p></div>); };
  return (
    <div className="space-y-6">
      <div className="sticky top-16 z-10 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-trait bg-white px-5 py-4 lg:top-4 md:px-7">
        <label className="flex min-w-60 flex-1 items-center gap-3.5"><input type="checkbox" role="switch" className="inter" checked={m.auto} onChange={(e) => set({ ...m, auto: e.target.checked })} /><span><span className="font-medium">Défilement automatique</span><span className="block text-sm text-pierre">{m.auto ? "Les sliders avancent seuls." : "Le visiteur fait défiler lui-même."}</span></span></label>
        <p role="status" className="text-sm">{dirty ? <Pill tone="attente">Réglages non publiés</Pill> : <Pill tone="ok">La boutique est à jour</Pill>}</p>
        <div className="flex flex-wrap gap-2">{dirty && <button type="button" className="abtn" onClick={() => set(live)}>Annuler</button>}<button type="button" className="abtn abtn-p" disabled={busy || !dirty} onClick={publier}>{busy ? "Publication…" : "Publier"}</button></div>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div className="space-y-6">
          <Panel title="Un rythme tout prêt"><div className="grid gap-3 sm:grid-cols-3">{PRESETS.map((p) => <button key={p.id} type="button" aria-pressed={same({ ...p.v, auto: m.auto }, m)} onClick={() => set({ ...p.v, auto: m.auto })} className="rounded-lg border border-[#cfcac0] px-4 py-3.5 text-left transition-colors hover:border-or aria-pressed:border-noir aria-pressed:bg-noir aria-pressed:text-ivoire"><span className="block font-medium">{p.label}</span><span className="block text-sm opacity-75">{p.about}</span></button>)}</div></Panel>
          <Panel title="Sliders"><div className="space-y-7">{Reglage({ n: "slide" })}{Reglage({ n: "interval" })}</div></Panel>
          <Panel title="Transitions et apparitions"><div className="space-y-7">{Reglage({ n: "trans" })}{Reglage({ n: "cat" })}{Reglage({ n: "sec" })}</div></Panel>
        </div>
        <div className="xl:sticky xl:top-32"><Panel title="Aperçu" aside={<div role="group" aria-label="Appareil" className="flex gap-1 rounded-lg border border-trait p-1">{[false, true].map((t) => <button type="button" key={String(t)} aria-pressed={tel === t} onClick={() => setTel(t)} className="flex min-h-10 items-center gap-2 rounded-md px-3.5 text-[.9375rem] aria-pressed:bg-noir aria-pressed:text-ivoire"><Icon name={t ? "mobile" : "laptop"} />{t ? "Téléphone" : "Ordinateur"}</button>)}</div>}>
          <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Section montrée">{lieux.map((l) => <button key={l.id} type="button" aria-pressed={ici === l.id} onClick={() => voir(l.id)} className="min-h-10 rounded-md border border-trait px-3.5 text-[.9375rem] aria-pressed:border-noir aria-pressed:font-medium">{l.label}</button>)}<button type="button" className="abtn ml-auto" onClick={() => { dire({ rejouer: true }); dire({ aller: ici }); }}><Icon name="play" className="size-3.5" />Rejouer l&apos;apparition</button></div>
          <div ref={box} className={tel ? "mx-auto max-w-[20rem]" : ""}><div className={`overflow-hidden border border-noir bg-noir ${tel ? "rounded-[1.75rem] border-8" : "rounded-lg border-4"}`} style={{ height: h * k + (tel ? 16 : 8) }}>{k > 0 && <iframe ref={frame} key={String(tel)} title="Aperçu des vitesses" src="/admin/apercu?vitesse=1" style={{ width: w, height: h, transform: `scale(${(w * k - (tel ? 16 : 8)) / w})`, transformOrigin: "0 0", border: 0 }} />}</div></div>
          <p className="mt-4 text-sm text-pierre">C&apos;est votre vraie page d&apos;accueil. Vos changements s&apos;y voient aussitôt ; vos clients ne les reçoivent qu&apos;après « Publier ».</p>
        </Panel></div>
      </div>
      <Info>Un visiteur qui a demandé à son téléphone de réduire les animations ne voit aucun mouvement automatique, quels que soient ces réglages.</Info>
    </div>
  );
}
