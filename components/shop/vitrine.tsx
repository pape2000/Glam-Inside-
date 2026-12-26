"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon, Price, src } from "@/components/ui";
import { calme, useMotion } from "./motion";
import { QuickAdd } from "./quick-add";

export type Piece = { key: string; href: string; name: string; kind: string; price: number | null; compareAt: number | null; image: string; fx: number; fy: number; zoom: number; add: { id: number; slug: string; options: boolean } | null };
const W = [640, 1080, 1600];
/**
 * Vitrine : des photographies au même format, au même cadrage, bord à bord. Elle avance d'une pièce à la fois, sans fin.
 * Défilement natif au doigt, glisser à la souris, flèches du clavier. Elle se tait dès que le visiteur s'en occupe, et reprend ensuite.
 */
export function Vitrine({ pieces, title }: { pieces: Piece[]; title: string }) {
  const rail = useRef<HTMLUListElement>(null), n = pieces.length, [at, setAt] = useState(0), [on, setOn] = useState(true), [busy, setBusy] = useState(false), [seen, setSeen] = useState(false);
  const raf = useRef(0), drag = useRef(0), state = useRef({ at: 0 }), m = useMotion(), T = useRef(m.slide);
  useEffect(() => { T.current = m.slide; }, [m.slide]);
  /** La page peut être quittée pendant un mouvement : la rangée n'existe alors plus. */
  const pas = () => { const l = rail.current?.children; if (!l || l.length < 2) return 1; return (l[1] as HTMLElement).offsetLeft - (l[0] as HTMLElement).offsetLeft; };
  const lire = useCallback(() => { const r = rail.current; if (!r) return; const i = Math.round(r.scrollLeft / pas()); state.current.at = i; setAt(((i % n) + n) % n); }, [n]);
  /** Trois séries identiques se suivent : une fois à l'arrêt, on revient à celle du milieu sans que rien ne bouge à l'écran. */
  const centrer = useCallback(() => { const r = rail.current; if (!r || raf.current || drag.current) return; const i = Math.round(r.scrollLeft / pas()); if (i < n || i >= 2 * n) r.scrollLeft += (i < n ? n : -n) * pas(); lire(); }, [n, lire]);
  const aller = useCallback((d: number) => {
    const r = rail.current; if (!r) return; cancelAnimationFrame(raf.current); raf.current = 0; const p = pas(); let from = r.scrollLeft, i = Math.round(from / p) + d;
    if (i < 1 || i > 3 * n - Math.ceil(r.clientWidth / p) - 1) { const j = (i < 1 ? n : -n) * p; r.scrollLeft = from + j; from += j; i += j / p; }
    const to = i * p, t0 = performance.now(), ms = calme() ? 1 : T.current; r.style.scrollSnapType = "none";
    const go = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; r.scrollLeft = from + (to - from) * e; if (k < 1) raf.current = requestAnimationFrame(go); else { raf.current = 0; r.style.scrollSnapType = ""; centrer(); } };
    raf.current = requestAnimationFrame(go); setAt(((i % n) + n) % n);
  }, [n, centrer]);
  useEffect(() => {
    const r = rail.current!; r.scrollLeft = n * pas(); if (calme()) setOn(false);
    let t: ReturnType<typeof setTimeout>; const fin = () => { clearTimeout(t); t = setTimeout(centrer, 160); if (!raf.current) lire(); };
    r.addEventListener("scroll", fin, { passive: true });
    let w = r.clientWidth; const ro = new ResizeObserver(() => { if (r.clientWidth === w) return; w = r.clientWidth; r.scrollLeft = state.current.at * pas(); centrer(); }); ro.observe(r);
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: .35 }); io.observe(r);
    return () => { clearTimeout(t); cancelAnimationFrame(raf.current); raf.current = 0; r.removeEventListener("scroll", fin); ro.disconnect(); io.disconnect(); };
  }, [n, centrer, lire]);
  const marche = m.auto && on && seen && !busy;
  useEffect(() => { if (!marche) return; const t = setTimeout(() => { if (!document.hidden) aller(1); }, m.interval); return () => clearTimeout(t); }, [marche, at, aller, m.interval]);
  const saisir = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button) return; const r = rail.current!, x0 = e.clientX, s0 = r.scrollLeft; let last = x0, tl = e.timeStamp, v = 0; drag.current = 0;
    const mv = (ev: PointerEvent) => { const d = ev.clientX - x0; if (!drag.current && Math.abs(d) < 6) return; if (!drag.current) { cancelAnimationFrame(raf.current); raf.current = 0; r.style.scrollSnapType = "none"; } drag.current = Math.max(drag.current, Math.abs(d)); r.scrollLeft = s0 - d; const dt = ev.timeStamp - tl; if (dt > 0) v = (ev.clientX - last) / dt; last = ev.clientX; tl = ev.timeStamp; };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); if (!drag.current) return; setTimeout(() => { drag.current = 0; }, 0); const p = pas(), here = r.scrollLeft / p, goal = Math.abs(v) > .35 ? (v < 0 ? Math.ceil(here) : Math.floor(here)) : Math.round(here); raf.current = 0; aller(goal - Math.round(here)); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  };
  return (
    <div role="group" aria-roledescription="vitrine" aria-label={title} onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); aller(1); } if (e.key === "ArrowLeft") { e.preventDefault(); aller(-1); } }}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setBusy(true); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setBusy(false); }} onTouchStart={() => setBusy(true)} onTouchEnd={() => setTimeout(() => setBusy(false), 2500)} onFocus={(e) => { if (e.target.matches(":focus-visible")) setBusy(true); }} onBlur={() => setBusy(false)}>
      <ul ref={rail} onPointerDown={saisir} onDragStart={(e) => e.preventDefault()} onClickCapture={(e) => { if (drag.current > 6) { e.preventDefault(); e.stopPropagation(); } }}
        className="vitrine relative flex cursor-grab select-none snap-x snap-mandatory gap-[3px] overflow-x-auto overscroll-x-contain active:cursor-grabbing">
        {[0, 1, 2].flatMap((c) => pieces.map((p, i) => { const copy = c !== 1; return (
          <li key={`${c}-${p.key}`} aria-hidden={copy || undefined} inert={copy || undefined} data-piece={i} className="carte relative w-[var(--piece)] flex-none snap-start">
            <Link href={p.href} draggable={false} aria-label={p.name} className="relative block aspect-[4/5] overflow-hidden bg-[#0d0805] focus-visible:outline-offset-[-4px]">
              <img src={src(p.image, 640)} srcSet={W.map((w) => `${src(p.image, w)} ${w}w`).join(", ")} sizes="(min-width: 1280px) 27vw, (min-width: 768px) 38vw, 78vw" alt="" width={1080} height={1350} loading="lazy" decoding={copy ? "sync" : "async"} draggable={false} className="zoom h-full w-full object-cover" style={p.zoom > 100 ? { objectPosition: `${p.fx}% ${p.fy}%`, scale: String(p.zoom / 100), transformOrigin: `${p.fx}% ${p.fy}%` } : { objectPosition: `${p.fx}% ${p.fy}%` }} />
            </Link>
            {p.add && p.price !== null && <QuickAdd id={p.add.id} name={p.name} slug={p.add.slug} price={p.price} options={p.add.options} fixe />}
            <div className="flex items-baseline justify-between gap-5 px-4 pt-4 max-md:flex-col max-md:gap-1.5 md:px-5"><Link href={p.href} tabIndex={-1} draggable={false} className="nom max-w-full min-w-0 truncate opacity-90 transition-opacity hover:opacity-100">{p.name}</Link>{p.price !== null && <Price price={p.price} className="flex-none text-sm opacity-75" />}</div>
          </li>); }))}
      </ul>
      <div className="wrap mt-8 flex items-center gap-3 sm:gap-5 md:mt-11 md:gap-8">
        <p className="w-14 flex-none font-display text-lg tabular-nums" aria-live="off"><span className="text-or-clair">{at + 1}</span><span className="opacity-55"> / {n}</span></p>
        <div className="flex min-w-0 flex-1 gap-1 sm:gap-1.5" role="group" aria-label="Choisir une pièce">{pieces.map((p, i) => <button key={p.key} type="button" aria-label={p.name} aria-current={i === at || undefined} onClick={() => aller(i - at)} className="group/b flex h-11 flex-1 items-center"><span className="relative block h-px w-full overflow-hidden bg-current/25 transition-[height,background-color] duration-300 group-hover/b:h-[3px] group-hover/b:bg-current/50">{i === at && <span key={`${at}-${marche}`} className={`absolute inset-0 origin-left bg-or-clair ${marche ? "[animation:remplir_var(--m-int)_linear_both]" : ""}`} />}</span></button>)}</div>
        <div className="flex flex-none items-center gap-1.5 sm:gap-2.5">
          {m.auto && <button type="button" onClick={() => setOn(!on)} aria-label={on ? "Arrêter le défilement" : "Reprendre le défilement"} className="grid size-11 place-items-center rounded-full opacity-70 transition-opacity hover:opacity-100 max-sm:w-9"><Icon name={on ? "pause" : "play"} className="size-3.5" /></button>}
          <button type="button" onClick={() => aller(-1)} aria-label="Pièce précédente" className="fleche"><Fleche /></button>
          <button type="button" onClick={() => aller(1)} aria-label="Pièce suivante" className="fleche"><Fleche droite /></button>
        </div>
      </div>
    </div>
  );
}
/** Flèche longue et fine : le trait s'allonge au survol. */
const Fleche = ({ droite }: { droite?: boolean }) => <svg viewBox="0 0 34 12" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`w-7 ${droite ? "" : "-scale-x-100"}`}><path className="trait" d="M2 6h30" /><path d="m27 1.500 5 4.500-5 4.500" /></svg>;
