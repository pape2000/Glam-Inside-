"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon, Price, src } from "@/components/ui";

export type Piece = { key: string; href: string; name: string; kind: string; price: number | null; compareAt: number | null; image: string; fx: number; fy: number; zoom: number };
// Trois formats qui alternent : le ruban respire comme les pages d'un catalogue.
const SHAPE = ["w-[clamp(15rem,22vw,23rem)] aspect-[4/5]", "w-[clamp(11.5rem,15.500vw,16rem)] aspect-[3/4] mb-[clamp(2rem,5vw,5rem)]", "w-[clamp(16.5rem,25vw,27rem)] aspect-square mt-[clamp(1.5rem,3vw,3rem)]", "w-[clamp(12.5rem,18vw,18.5rem)] aspect-[3/4]", "w-[clamp(14rem,20vw,21rem)] aspect-[4/5] mb-[clamp(1.5rem,4vw,4rem)]"];
const SPEED = 34; // pixels par seconde
/**
 * Ruban continu. La pièce au centre donne son nom sous le ruban. On peut le prendre à la main, il garde son élan, puis reprend son pas.
 * Il ralentit jusqu'à l'arrêt sous le pointeur, ne tourne pas hors de l'écran, et reste immobile si le visiteur refuse les animations.
 */
export function Defile({ pieces }: { pieces: Piece[] }) {
  const box = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null), [at, setAt] = useState(0), [on, setOn] = useState(true);
  const m = useRef({ x: 0, v: 0, set: 0, hold: false, drag: false, moved: 0, on: true, calm: false, goal: null as number | null, at: 0 });
  const nodes = useRef<{ el: HTMLElement; img: HTMLElement; mid: number; w: number }[]>([]);
  const draw = useCallback(() => {
    const s = m.current, w = box.current?.clientWidth ?? 0; if (!s.set || !track.current) return;
    const x = ((s.x % s.set) + s.set) % s.set; if (s.goal !== null) s.goal += x - s.x; s.x = x; track.current.style.transform = `translate3d(${-s.x}px,0,0)`;
    let best = 1e9, who = s.at;
    for (let i = 0; i < nodes.current.length; i++) {
      const n = nodes.current[i], d = n.mid - s.x - w / 2; if (Math.abs(d) < best) { best = Math.abs(d); who = i; }
      // Parallaxe : la photo glisse un peu moins vite que son cadre.
      if (Math.abs(d) < w / 2 + n.w) n.img.style.transform = `translate3d(${((d / w) * -7).toFixed(2)}%,0,0)`;
    }
    who %= pieces.length; if (who !== s.at) { s.at = who; setAt(who); }
  }, [pieces.length]);
  useEffect(() => {
    const s = m.current, b = box.current!, t = track.current!, calm = matchMedia("(prefers-reduced-motion: reduce)");
    const size = () => {
      nodes.current = [...t.querySelectorAll<HTMLElement>("[data-piece]")].map((el) => ({ el, img: el.querySelector<HTMLElement>("[data-glisse]")!, mid: el.offsetLeft + el.offsetWidth / 2, w: el.offsetWidth }));
      const a = nodes.current[0], z = nodes.current[pieces.length]; const first = !s.set; s.set = a && z ? z.el.offsetLeft - a.el.offsetLeft : 0; if (first && a) s.x = a.mid - b.clientWidth / 2; draw();
    };
    s.calm = calm.matches; s.on = !calm.matches; setOn(s.on); size();
    const ro = new ResizeObserver(size); ro.observe(b);
    let raf = 0, last = 0, seen = false;
    const loop = (now: number) => {
      const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
      if (s.goal !== null) { const d = s.goal - s.x; if (Math.abs(d) < .6) { s.x = s.goal; s.goal = null; s.v = 0; } else s.x += d * Math.min(1, dt * 5.5); }
      else if (!s.drag) { const aim = s.on && !s.hold ? SPEED : 0; s.v += (aim - s.v) * Math.min(1, dt * 2.4); s.x += s.v * dt; }
      draw(); raf = seen ? requestAnimationFrame(loop) : 0;
    };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }, { rootMargin: "80px" });
    io.observe(b); return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); };
  }, [draw, pieces.length]);
  const step = (d: 1 | -1) => { const s = m.current, w = box.current!.clientWidth; const c = s.x + w / 2, l = nodes.current.flatMap((n) => [n.mid - s.set, n.mid, n.mid + s.set]).sort((a, b) => a - b); const to = d > 0 ? l.find((x) => x > c + 40) : [...l].reverse().find((x) => x < c - 40); if (to !== undefined) s.goal = to - w / 2; };
  const p = pieces[at] ?? pieces[0];
  const down = (e: React.PointerEvent) => { if (e.button) return; const s = m.current, el = e.currentTarget as HTMLElement, x0 = e.clientX, from = s.x, id = e.pointerId; let last = x0, tl = e.timeStamp; s.moved = 0; s.goal = null;
    const mv = (ev: PointerEvent) => { if (ev.pointerId !== id) return; const dx = ev.clientX - x0; s.moved = Math.max(s.moved, Math.abs(dx)); if (s.moved > 6 && !s.drag) { s.drag = true; el.setPointerCapture?.(id); } if (!s.drag) return; s.x = from - dx; const dt = (ev.timeStamp - tl) / 1000; if (dt > 0) s.v = s.v * .6 + ((last - ev.clientX) / dt) * .4; last = ev.clientX; tl = ev.timeStamp; };
    const up = (ev: PointerEvent) => { if (ev.pointerId !== id) return; s.drag = false; s.v = Math.max(-2200, Math.min(2200, s.v)); if (s.calm) s.v = 0; removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up); };
  return (
    <div role="group" aria-roledescription="défilé" aria-label="Photographies de la sélection">
      <div ref={box} className="relative cursor-grab touch-pan-y select-none overflow-hidden active:cursor-grabbing" onPointerDown={down} onPointerEnter={(e) => { if (e.pointerType === "mouse") m.current.hold = true; }} onPointerLeave={() => { m.current.hold = false; }} onClickCapture={(e) => { if (m.current.moved > 6) { e.preventDefault(); e.stopPropagation(); } }} onDragStart={(e) => e.preventDefault()}>
        <div ref={track} className="flex w-max items-center will-change-transform">
          {[0, 1, 2].map((copy) => <ul key={copy} aria-hidden={copy > 0 || undefined} className="flex items-center">{pieces.map((x, i) => (
            <li key={x.key} data-piece className={`flex-none pr-[clamp(.75rem,1.6vw,1.75rem)] ${SHAPE[i % SHAPE.length].replace(/aspect-\S+/, "")}`}>
              <Link href={x.href} draggable={false} tabIndex={copy ? -1 : undefined} aria-label={copy ? undefined : x.name} onFocus={(e) => { if (!e.currentTarget.matches(":focus-visible")) return; box.current!.scrollLeft = 0; const n = nodes.current[i]; if (n) { m.current.goal = n.mid - box.current!.clientWidth / 2; m.current.hold = true; } }} onBlur={() => { m.current.hold = false; }}
                className={`${i % 2 ? "cadre-s" : "cadre"} relative block overflow-hidden bg-[#15130f] ${SHAPE[i % SHAPE.length].match(/aspect-\S+/)![0]} focus-visible:outline-offset-[-4px]`}>
                <span data-glisse className="absolute inset-y-0 -left-[7%] -right-[7%] block will-change-transform"><img src={src(x.image, 1080)} srcSet={[640, 1080, 1600].map((w) => `${src(x.image, w)} ${w}w`).join(", ")} sizes="(min-width: 1024px) 32vw, 70vw" alt="" loading="lazy" decoding="async" draggable={false} className="h-full w-full object-cover" style={{ objectPosition: `${x.fx}% ${x.fy}%`, transform: x.zoom > 100 ? `scale(${x.zoom / 100})` : undefined, transformOrigin: `${x.fx}% ${x.fy}%` }} /></span>
              </Link></li>))}</ul>)}
        </div>
      </div>
      <div className="wrap mt-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-6 md:mt-9">
        <Link key={at} href={p.href} className="group min-h-[6.5rem] flex-1 basis-72 [animation:nom_.6s_var(--ease-luxe)_both]"><span className="block text-[.9375rem] opacity-65">{p.kind || "Pièce choisie"}</span><span className="t2 mt-1 block underline-offset-8 group-hover:underline">{p.name}</span>{p.price !== null && <Price price={p.price} compareAt={p.compareAt} className="mt-2.5 block text-lg" />}</Link>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => step(-1)} aria-label="Pièce précédente" className="rond"><Icon name="left" className="size-4.5" /></button>
          <button type="button" onClick={() => { const n = !on; setOn(n); m.current.on = n; }} aria-label={on ? "Arrêter le défilement" : "Reprendre le défilement"} className="rond"><Icon name={on ? "pause" : "play"} className="size-4" /></button>
          <button type="button" onClick={() => step(1)} aria-label="Pièce suivante" className="rond"><Icon name="chevron" className="size-4.5" /></button>
        </div>
      </div>
    </div>
  );
}
