// Vitesse des animations : réglée dans Sections › Animations et vitesse, appliquée à toute la boutique. Toutes les durées sont en millisecondes.
export type Motion = { auto: boolean; interval: number; slide: number; trans: number; cat: number; sec: number };
export type MotionKey = Exclude<keyof Motion, "auto">;
export const MOTION: Motion = { auto: true, interval: 4500, slide: 650, trans: 550, cat: 500, sec: 700 };
export const LIMITS: Record<MotionKey, { min: number; max: number; step: number; label: string; hint: string }> = {
  slide: { min: 200, max: 1800, step: 50, label: "Vitesse de défilement des sliders", hint: "Le temps que met la rangée pour avancer d'une pièce : Or & ambre, carrousel." },
  interval: { min: 2000, max: 15000, step: 500, label: "Intervalle entre deux changements automatiques", hint: "Le temps pendant lequel une pièce reste affichée avant la suivante. Indépendant de la vitesse." },
  trans: { min: 150, max: 1500, step: 50, label: "Durée des transitions", hint: "Ouverture des panneaux de Dernières arrivées, survol des photos, panier, menu et recherche." },
  cat: { min: 150, max: 1500, step: 50, label: "Vitesse de passage des catégories", hint: "Les univers au survol, et le menu des catégories." },
  sec: { min: 0, max: 1800, step: 50, label: "Vitesse des animations des sections", hint: "L'apparition des sections quand le visiteur descend dans la page. À 0, elles s'affichent aussitôt." },
};
export const PRESETS: { id: string; label: string; about: string; v: Omit<Motion, "auto"> }[] = [
  { id: "rapide", label: "Rapide", about: "Vif, sans attente", v: { slide: 400, interval: 3000, trans: 300, cat: 300, sec: 400 } },
  { id: "equilibre", label: "Équilibré", about: "Le réglage conseillé", v: { slide: 650, interval: 4500, trans: 550, cat: 500, sec: 700 } },
  { id: "pose", label: "Posé", about: "Lent et cérémonieux", v: { slide: 1100, interval: 7000, trans: 900, cat: 900, sec: 1200 } },
];
/** N'accepte que des durées connues, dans leurs bornes. L'intervalle laisse toujours au mouvement le temps de finir. */
export function cleanMotion(raw: unknown): Motion {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>, out = { ...MOTION, auto: r.auto !== false };
  for (const k of Object.keys(LIMITS) as MotionKey[]) { const l = LIMITS[k], v = Number(r[k]); if (r[k] !== undefined && r[k] !== null && r[k] !== "" && Number.isFinite(v)) out[k] = Math.min(l.max, Math.max(l.min, Math.round(v / l.step) * l.step)); }
  out.interval = Math.max(out.interval, out.slide + 1000);
  return out;
}
export const motionVars = (m: Motion) => ({ "--m-slide": `${m.slide}ms`, "--m-int": `${m.interval}ms`, "--m-trans": `${m.trans}ms`, "--m-cat": `${m.cat}ms`, "--m-sec": `${m.sec}ms` });
