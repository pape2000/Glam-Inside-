"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NATURE, phrase, simulated, type Presence } from "@/lib/presence";
/** Le badge lui-même. Le gestionnaire montre le même dans son aperçu. */
export function Badge({ v, n, className = "", ref }: { v: Presence; n: number; className?: string; ref?: React.Ref<HTMLParagraphElement> }) {
  return <p ref={ref} className={`presence ${className}`} style={{ color: v.color, background: v.bg }}><span className="presence-point" aria-hidden="true" /><span>{phrase(v, n)}{v.mode === "simulation" && <span className="opacity-80"> · {NATURE}</span>}</span></p>;
}
/** Badge flottant, présent sur toutes les pages et pendant le défilement. Il ne reçoit pas les clics : il ne gêne jamais un bouton placé dessous. */
export function Presence({ initial }: { initial: Presence }) {
  const [v, setV] = useState(initial), [n, setN] = useState(0), path = usePathname(), el = useRef<HTMLParagraphElement>(null), montre = v.publicDisplay && n >= (v.mode === "simulation" ? 1 : v.seuil);
  // Les réglages sont relus à chaque page, au retour sur l'onglet et à intervalle régulier : un enregistrement se voit sans recharger.
  useEffect(() => {
    let stop = false, t: ReturnType<typeof setTimeout>;
    const lire = async () => {
      clearTimeout(t); if (document.hidden) return;
      const d = await fetch("/api/live").then((r) => (r.ok ? r.json() : null)).catch(() => null); if (stop) return;
      if (d) { if (d.show) { setV(d.reglages); setN(d.count); } else setV((x) => ({ ...x, publicDisplay: false })); }
      t = setTimeout(lire, (d?.show ? (d.simulated ? 30 : d.reglages.refresh) : 60) * 1000);
    };
    lire(); document.addEventListener("visibilitychange", lire);
    return () => { stop = true; clearTimeout(t); document.removeEventListener("visibilitychange", lire); };
  }, [path]);
  useEffect(() => {
    if (!v.publicDisplay || v.mode !== "simulation") return;
    let t: ReturnType<typeof setTimeout>; const pas = v.interval * 1000, go = () => { setN(simulated(v)); t = setTimeout(go, pas - (Date.now() % pas) + 20); };
    go(); return () => clearTimeout(t);
  }, [v]);
  // En haut : toujours juste sous le menu, ou sous la barre des filtres quand elle s'y accroche.
  useEffect(() => {
    if (!montre || v.position !== "haut") return;
    let r = 0; const placer = () => { r = 0; const h = document.querySelector("header")?.getBoundingClientRect().bottom ?? 76, f = document.querySelector('[data-barre="haut"]')?.getBoundingClientRect(); if (el.current) el.current.style.top = `${Math.round(Math.max(h, f && f.top <= h + 2 ? f.bottom : 0) + 12)}px`; }, suivre = () => { r ||= requestAnimationFrame(placer); };
    placer(); addEventListener("scroll", suivre, { passive: true }); addEventListener("resize", suivre); return () => { cancelAnimationFrame(r); removeEventListener("scroll", suivre); removeEventListener("resize", suivre); if (el.current) el.current.style.top = ""; };
  }, [montre, v.position, path]);
  if (!montre) return null;
  return <Badge ref={el} v={v} n={n} className={`no-print presence-fixe ${v.position === "haut" ? "presence-haut" : "presence-bas"}`} />;
}
