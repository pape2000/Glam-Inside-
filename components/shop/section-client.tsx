"use client";
import { useEffect, useRef, useState } from "react";
import { Icon, Img } from "@/components/ui";
import { calme, useMotion } from "./motion";
type Slide = { image: string | null; title: string; text: string; button: string; link: string };
/** Carrousel : il avance seul si le défilement automatique est activé, et se tait dès que le visiteur s'en occupe. */
export function Carousel({ slides, height, wa }: { slides: Slide[]; height: number; wa: string }) {
  const rail = useRef<HTMLUListElement>(null), raf = useRef(0), [i, setI] = useState(0), [on, setOn] = useState(true), [busy, setBusy] = useState(false), m = useMotion(), many = slides.length > 1, marche = m.auto && many && on && !busy;
  const go = (k: number) => {
    const r = rail.current; if (!r) return; cancelAnimationFrame(raf.current); const from = r.scrollLeft, to = ((k + slides.length) % slides.length) * r.clientWidth, t0 = performance.now(), ms = calme() ? 1 : m.slide; r.style.scrollSnapType = "none";
    const pas = (t: number) => { const x = Math.min(1, Math.max(0, (t - t0) / ms)), e = x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; r.scrollLeft = from + (to - from) * e; if (x < 1) raf.current = requestAnimationFrame(pas); else r.style.scrollSnapType = ""; }; raf.current = requestAnimationFrame(pas);
  };
  useEffect(() => { if (calme()) setOn(false); return () => cancelAnimationFrame(raf.current); }, []);
  useEffect(() => { if (!marche) return; const t = setTimeout(() => { if (!document.hidden) go(i + 1); }, m.interval); return () => clearTimeout(t); }, [marche, i, m.interval]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="relative" role="region" aria-roledescription="carrousel" aria-label="À la une" onPointerEnter={(e) => { if (e.pointerType === "mouse") setBusy(true); }} onPointerLeave={() => setBusy(false)} onTouchStart={() => setBusy(true)} onTouchEnd={() => setTimeout(() => setBusy(false), 2500)} onFocus={(e) => { if (e.target.matches(":focus-visible")) setBusy(true); }} onBlur={() => setBusy(false)}>
      <ul ref={rail} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]" onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {slides.map((s, k) => { const href = s.link === "whatsapp" ? `https://wa.me/${wa}` : s.link; const H = k ? "h2" : "h1"; return (
          <li key={k} aria-label={`${k + 1} sur ${slides.length}`} className="relative isolate grid w-full flex-none snap-start items-end bg-noir text-ivoire" style={{ minHeight: `min(${height}svh, 60rem)` }}>
            <Img id={s.image} alt="" sizes="100vw" priority={k === 0} className="absolute inset-0 -z-10 h-full w-full object-cover" /><div className="absolute inset-0 -z-10 bg-linear-to-t from-noir/85 via-noir/25 to-transparent" />
            <div className="wrap pb-24 pt-32"><H className="t1 max-w-4xl">{s.title}</H>{s.text && <p className="mt-6 max-w-md text-lg text-ivoire/85">{s.text}</p>}{s.button && href && <a href={href} className="btn btn-noir mt-9">{s.button}</a>}</div>
          </li>); })}
      </ul>
      {slides.length > 1 && <div className="absolute inset-x-0 bottom-6"><div className="wrap flex items-center gap-3"><button className="grid size-12 place-items-center rounded-full border border-ivoire/50" onClick={() => go(i - 1)} aria-label="Vue précédente"><Icon name="left" /></button><button className="grid size-12 place-items-center rounded-full border border-ivoire/50" onClick={() => go(i + 1)} aria-label="Vue suivante"><Icon name="chevron" /></button>{m.auto && <button className="grid size-12 place-items-center rounded-full border border-ivoire/50" onClick={() => setOn(!on)} aria-label={on ? "Arrêter le défilement" : "Reprendre le défilement"}><Icon name={on ? "pause" : "play"} className="size-4" /></button>}<span className="ml-2 tabular-nums text-sm" aria-live="polite">{i + 1} / {slides.length}</span></div></div>}
    </div>
  );
}
export function Newsletter({ label }: { label: string }) {
  const [st, setSt] = useState<{ ok?: boolean; msg?: string; busy?: boolean }>({});
  if (st.ok) return <p role="status" className="t3">C&apos;est noté. À très vite.</p>;
  return (
    <form onSubmit={async (e) => { e.preventDefault(); const email = new FormData(e.currentTarget).get("email"); setSt({ busy: true }); const r = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) }).catch(() => null); const d = await r?.json().catch(() => null); setSt(r?.ok ? { ok: true } : { msg: d?.error ?? "Connexion interrompue. Réessayez." }); }}>
      <label htmlFor="nl" className="etiq">Votre adresse e-mail</label>
      <div className="flex flex-col gap-3 sm:flex-row"><input id="nl" name="email" type="email" required autoComplete="email" className="champ" /><button className="btn btn-noir flex-none" disabled={st.busy}>{label}</button></div>
      <p role="alert" className="mt-2 text-sm">{st.msg ?? ""}</p>
    </form>
  );
}
