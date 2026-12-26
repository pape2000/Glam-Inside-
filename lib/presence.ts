/** Compteur de visiteurs : règles communes au serveur, à la boutique et au gestionnaire. Uniquement des visiteurs réels, jamais un nombre fabriqué. */
export type Presence = { publicDisplay: boolean; /** Secondes entre deux lectures. */ refresh: number; /** Nombre à partir duquel le badge se montre. */ seuil: number; color: string; bg: string; position: "bas" | "haut" };
export const PRESENCE: Presence = { publicDisplay: false, refresh: 30, seuil: 1, color: "#ffffff", bg: "#0a0a0a", position: "bas" };
export const BORNES = { refresh: [10, 600], seuil: [1, 99] } as const;
/** Seul texte du badge. Il n'est pas réglable. */
export const TEXTE = "Personnes visitant la boutique";
const hex = (v: unknown, d: string) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : d);
export function cleanPresence(x: unknown): Presence {
  const o = (x ?? {}) as Record<string, unknown>, n = (k: keyof typeof BORNES) => { const v = Math.round(Number(o[k])); return Number.isFinite(v) && o[k] !== null && o[k] !== undefined ? Math.min(BORNES[k][1], Math.max(BORNES[k][0], v)) : PRESENCE[k]; };
  return { publicDisplay: o.publicDisplay === true, refresh: n("refresh"), seuil: n("seuil"), color: hex(o.color, PRESENCE.color), bg: hex(o.bg, PRESENCE.bg), position: o.position === "haut" ? "haut" : "bas" };
}
const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
