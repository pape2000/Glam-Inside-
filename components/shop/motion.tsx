"use client";
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cleanMotion, MOTION, motionVars, type Motion } from "@/lib/motion";

const Ctx = createContext<Motion>(MOTION);
export const useMotion = () => useContext(Ctx);
export const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Diffuse les vitesses choisies à toute la boutique. « live » : l'aperçu du gestionnaire les reçoit pendant le réglage, sans rien enregistrer. */
export function MotionRoot({ value, live, style, children }: { value: Motion; live?: boolean; style?: CSSProperties; children: ReactNode }) {
  const [essai, set] = useState<Motion | null>(null), v = (live && essai) || value;
  useEffect(() => {
    if (!live) return;
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.type !== "gi-vitesse") return;
      if (e.data.motion) set(cleanMotion(e.data.motion));
      if (typeof e.data.aller === "string") { const el = document.getElementById(`s-${e.data.aller}`); if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: "instant" as ScrollBehavior }); } // jamais scrollIntoView : il déplacerait aussi la page du gestionnaire
      if (e.data.rejouer) dispatchEvent(new Event("gi-rejouer"));
    };
    addEventListener("message", on); parent.postMessage({ type: "gi-pret" }, location.origin); return () => removeEventListener("message", on);
  }, [live]);
  return <Ctx.Provider value={v}><div style={{ ...motionVars(v), ...style } as CSSProperties}>{children}</div></Ctx.Provider>;
}
/** Fait apparaître les blocs « data-rv » à leur entrée dans l'écran. Sans JavaScript, ou s'ils sont déjà visibles, rien n'est jamais masqué. */
export function Apparition({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), { sec } = useMotion(), off = sec === 0;
  useEffect(() => {
    const root = ref.current!; if (off || calme()) return;
    const io = new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting) { (e.target as HTMLElement).dataset.rv = "vu"; io.unobserve(e.target); } }), { rootMargin: "0px 0px -7% 0px" });
    const armer = (tout: boolean) => root.querySelectorAll<HTMLElement>("[data-rv]").forEach((el) => { if (tout || el.getBoundingClientRect().top > innerHeight) { el.dataset.rv = "attente"; io.observe(el); } });
    armer(false);
    const again = () => { armer(true); }; addEventListener("gi-rejouer", again);
    return () => { removeEventListener("gi-rejouer", again); io.disconnect(); root.querySelectorAll<HTMLElement>("[data-rv]").forEach((el) => { el.dataset.rv = ""; }); };
  }, [off]);
  return <div ref={ref}>{children}</div>;
}
