/** Compteur de visiteurs : règles communes au serveur, à la boutique et au gestionnaire. */
export type Presence = {
  publicDisplay: boolean; mode: "real" | "simulation"; min: number; max: number;
  /** Simulation : secondes entre deux valeurs. */ interval: number;
  /** Comptage réel : secondes entre deux lectures, et nombre à partir duquel le badge se montre. */ refresh: number; seuil: number;
  /** « {n} » est remplacé par le nombre. Vide : phrase de la maison, accordée au singulier et au pluriel. */ text: string;
  color: string; bg: string; position: "bas" | "haut";
};
export const PRESENCE: Presence = { publicDisplay: false, mode: "real", min: 3, max: 12, interval: 20, refresh: 30, seuil: 2, text: "", color: "#ffffff", bg: "#0a0a0a", position: "bas" };
export const BORNES = { min: [1, 999], max: [1, 999], interval: [3, 600], refresh: [10, 600], seuil: [1, 99] } as const;
/** Un nombre simulé n'est pas une mesure : le badge le dit toujours, en deux mots simples. Ce texte n'est pas réglable. */
export const NATURE = "chiffre illustratif";
const hex = (v: unknown, d: string) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : d);
export function cleanPresence(x: unknown): Presence {
  const o = (x ?? {}) as Record<string, unknown>, n = (k: keyof typeof BORNES) => { const v = Math.round(Number(o[k])); return Number.isFinite(v) && o[k] !== null && o[k] !== undefined ? Math.min(BORNES[k][1], Math.max(BORNES[k][0], v)) : PRESENCE[k]; };
  const min = n("min"); return { publicDisplay: o.publicDisplay === true, mode: o.mode === "simulation" ? "simulation" : "real", min, max: Math.max(min, n("max")), interval: n("interval"), refresh: n("refresh"), seuil: n("seuil"), text: String(o.text ?? "").slice(0, 80), color: hex(o.color, PRESENCE.color), bg: hex(o.bg, PRESENCE.bg), position: o.position === "haut" ? "haut" : "bas" };
}
/** Valeur simulée : elle dépend seulement de l'heure, donc tous les écrans montrent la même. Jamais enregistrée, jamais dans les statistiques. */
export function simulated(v: Pick<Presence, "min" | "max" | "interval">, now = Date.now()) {
  const noise = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); }, at = (s: number) => v.min + Math.floor((v.max - v.min + 1) * Math.min(0.9999, noise(s) * 0.4 + noise(Math.floor(s / 6)) * 0.6));
  // Deux nombres de suite ne sont jamais identiques, dès que la fourchette le permet : on rejoue la courte série en cours.
  const s = Math.floor(now / 1000 / v.interval); let vu = at(s - (s % 60) - 1);
  for (let i = s - (s % 60); i <= s; i++) { const a = at(i); vu = a !== vu || v.max === v.min ? a : a < v.max ? a + 1 : a - 1; }
  return vu;
}
export const phrase = (v: Pick<Presence, "text">, n: number) => (v.text ? v.text.replace(/\{n\}/g, String(n)) : `${n} ${n > 1 ? "personnes visitent" : "personne visite"} la boutique`);
const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
