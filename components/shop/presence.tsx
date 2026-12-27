"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { depart, NATURE, suivant, type Presence } from "@/lib/presence";
/** Le badge lui-même : le texte choisi, le nombre et, s'il est simulé, sa nature. Le gestionnaire montre le même dans son aperçu. */
export function Badge({ v, n, className = "", ref }: { v: Presence; n: number; className?: string; ref?: React.Ref<HTMLParagraphElement> }) {
  return <p ref={ref} className={`presence ${className}`} style={{ color: v.color, background: v.bg }}>{v.texte && <span className="truncate">{v.texte}</span>} <strong>{n}</strong>{v.mode === "simulation" && <> <small>{NATURE}</small></>}</p>;
}
/** Badge flottant, présent sur toutes les pages et pendant le défilement. Il ne reçoit pas les clics : il ne gêne jamais un bouton placé dessous. */
export function Presence({ initial }: { initial: Presence }) {
  const [v, setV] = useState(initial), [reel, setReel] = useState(0), [simule, setSimule] = useState(0), [lu, setLu] = useState(false), simulation = v.mode === "simulation", n = simulation ? simule : reel, path = usePathname(), el = useRef<HTMLParagraphElement>(null), montre = lu && v.publicDisplay && n >= (simulation ? 1 : Math.max(1, v.seuil)), regle = `${v.debutMin}-${v.debutMax}-${v.plafond}`;
  // Les réglages et le nombre sont relus à chaque page, au retour sur l'onglet et à intervalle régulier. Une lecture qui échoue retire le badge.
  useEffect(() => {
    let stop = false, t: ReturnType<typeof setTimeout>;
    const lire = async () => {
      clearTimeout(t); if (document.hidden) return;
      const d = await fetch("/api/live").then((r) => (r.ok ? r.json() : null)).catch(() => null); if (stop) return;
      if (d?.show) { setV(d.reglages); setReel(d.count ?? 0); } else { setReel(0); if (d) setV((x) => ({ ...x, publicDisplay: false })); } if (d) setLu(true);
      t = setTimeout(lire, (d?.show && d.reglages.mode === "reel" ? (d.count ? d.reglages.refresh : 5) : 60) * 1000);
    }, bientot = () => { clearTimeout(t); t = setTimeout(lire, 900); };
    // Le temps que la visite en cours soit elle-même enregistrée.
    bientot(); document.addEventListener("visibilitychange", bientot);
    return () => { stop = true; clearTimeout(t); document.removeEventListener("visibilitychange", bientot); };
  }, [path]);
  // Simulation : le nombre part de la fourchette choisie, puis monte à chaque mise à jour. Il est gardé pendant la visite, d'une page à l'autre.
  useEffect(() => {
    if (!lu || !v.publicDisplay || !simulation) return;
    const garder = (x: number) => { try { sessionStorage.setItem("gi-presence", JSON.stringify([regle, x])); } catch { /* Navigation privée. */ } return x; };
    let x = 0; try { const [r, y] = JSON.parse(sessionStorage.getItem("gi-presence") ?? "[]"); if (r === regle && Number.isSafeInteger(y) && y >= v.debutMin && y <= v.plafond) x = y; } catch { /* Première visite. */ }
    x ||= garder(depart(v)); setSimule(x);
    const t = setInterval(() => { if (!document.hidden) { x = garder(suivant(x, v)); setSimule(x); } }, v.refresh * 1000); return () => clearInterval(t);
  }, [lu, v.publicDisplay, simulation, regle, v.refresh, v.pasMin, v.pasMax]); // eslint-disable-line react-hooks/exhaustive-deps
  // En haut : toujours juste sous le menu, ou sous la barre des filtres quand elle s'y accroche.
  useEffect(() => {
    if (!montre || v.position !== "haut") return;
    let r = 0; const placer = () => { r = 0; const h = document.querySelector("header")?.getBoundingClientRect().bottom ?? 76, f = document.querySelector('[data-barre="haut"]')?.getBoundingClientRect(); if (el.current) el.current.style.top = `${Math.round(Math.max(h, f && f.top <= h + 2 ? f.bottom : 0) + 12)}px`; }, suivre = () => { r ||= requestAnimationFrame(placer); };
    placer(); addEventListener("scroll", suivre, { passive: true }); addEventListener("resize", suivre); return () => { cancelAnimationFrame(r); removeEventListener("scroll", suivre); removeEventListener("resize", suivre); if (el.current) el.current.style.top = ""; };
  }, [montre, v.position, path]);
  if (!montre) return null;
  return <Badge ref={el} v={v} n={n} className={`no-print presence-fixe ${v.position === "haut" ? "presence-haut" : "presence-bas"}`} />;
}
