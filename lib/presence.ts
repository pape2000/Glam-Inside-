/** Compteur de visiteurs : règles communes au serveur, à la boutique et au gestionnaire. Un nombre simulé et un nombre réel ne se mélangent jamais. */
export type Presence = {
  publicDisplay: boolean; mode: "simulation" | "reel"; /** Secondes entre deux mises à jour. */ refresh: number;
  /** Simulation : nombre de départ, augmentation à chaque mise à jour, nombre à ne pas dépasser. */ debutMin: number; debutMax: number; pasMin: number; pasMax: number; plafond: number;
  /** Visiteurs réels : nombre à partir duquel le badge se montre. */ seuil: number;
  /** Texte libre du badge. Vide : le nombre seul. */ texte: string; color: string; bg: string; position: "bas" | "haut";
};
export const TEXTE = "Personnes visitant la boutique";
export const PRESENCE: Presence = { publicDisplay: false, mode: "simulation", refresh: 30, debutMin: 20, debutMax: 25, pasMin: 1, pasMax: 3, plafond: 60, seuil: 1, texte: TEXTE, color: "#ffffff", bg: "#0a0a0a", position: "bas" };
export const BORNES = { refresh: [10, 600], debutMin: [20, 25], debutMax: [20, 25], pasMin: [1, 3], pasMax: [1, 3], plafond: [30, 500], seuil: [1, 99] } as const;
/** Toujours affiché avec un nombre simulé : il ne doit jamais passer pour une mesure. */
export const NATURE = "illustratif";
const hex = (v: unknown, d: string) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : d);
export function cleanPresence(x: unknown): Presence {
  const o = (x ?? {}) as Record<string, unknown>, n = (k: keyof typeof BORNES) => { const v = Math.round(Number(o[k])); return Number.isFinite(v) && o[k] !== null && o[k] !== undefined ? Math.min(BORNES[k][1], Math.max(BORNES[k][0], v)) : PRESENCE[k]; };
  const [d1, d2] = [n("debutMin"), n("debutMax")].sort((a, b) => a - b), [p1, p2] = [n("pasMin"), n("pasMax")].sort((a, b) => a - b);
  return { publicDisplay: o.publicDisplay === true, mode: o.mode === "reel" ? "reel" : "simulation", refresh: n("refresh"), debutMin: d1, debutMax: d2, pasMin: p1, pasMax: p2, plafond: n("plafond"), seuil: n("seuil"),
    texte: typeof o.texte === "string" ? o.texte.replace(/\s+/g, " ").trim().slice(0, 60) : TEXTE, color: hex(o.color, PRESENCE.color), bg: hex(o.bg, PRESENCE.bg), position: o.position === "haut" ? "haut" : "bas" };
}
const entre = (a: number, b: number, alea: () => number) => a + Math.floor(alea() * (b - a + 1));
export const depart = (v: Presence, alea = Math.random) => entre(v.debutMin, v.debutMax, alea);
/** Une mise à jour : de une à trois personnes de plus, jamais au-delà du plafond. */
export const suivant = (n: number, v: Presence, alea = Math.random) => (n >= v.plafond ? n : Math.min(v.plafond, n + entre(v.pasMin, v.pasMax, alea)));
/** Un texte qui parle de visiteurs réels ne peut pas accompagner un nombre simulé. */
export const pretendReel = (t: string) => /\br[ée]el|\bvrai|en direct|\blive\b|authenti|v[ée]rifi/i.test(t);
const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
