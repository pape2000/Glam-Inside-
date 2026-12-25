// Couverture vidéo : une source par appareil. Partagé par la boutique et le gestionnaire.
export type Side = { video: string | null; poster: string | null; fx: number; fy: number; rotate: 0 | 90 | 180 | 270 };
export type Cover = { enabled: boolean; desktop: Side; mobile: Side };
export type Device = "desktop" | "mobile";
/** À partir de cette largeur, le visiteur voit la vidéo « ordinateur ». */
export const WIDE = "(min-width: 768px)";
export const EMPTY_SIDE: Side = { video: null, poster: null, fx: 50, fy: 50, rotate: 0 };
export const NO_COVER: Cover = { enabled: false, desktop: EMPTY_SIDE, mobile: EMPTY_SIDE };
const UUID = /^[0-9a-f-]{36}$/;
const id = (v: unknown) => (UUID.test(String(v)) ? String(v) : null), pct = (v: unknown) => (Number.isFinite(Number(v ?? 50)) ? Math.min(100, Math.max(0, Math.round(Number(v ?? 50)))) : 50);
export function cleanSide(raw: unknown): Side {
  const o = (raw ?? {}) as Record<string, unknown>, r = Number(o.rotate);
  return { video: id(o.video), poster: id(o.poster), fx: pct(o.fx), fy: pct(o.fy), rotate: r === 90 || r === 180 || r === 270 ? r : 0 };
}
export function cleanCover(raw: unknown): Cover { const o = (raw ?? {}) as Record<string, unknown>; return { enabled: o.enabled === true, desktop: cleanSide(o.desktop), mobile: cleanSide(o.mobile) }; }
export const filled = (s: Side) => !!(s.video || s.poster);
/** Le point d'intérêt est réglé sur l'image redressée ; object-position s'applique au fichier d'origine. */
export function objectPosition({ fx, fy, rotate }: Side) {
  const [x, y] = rotate === 90 ? [fy, 100 - fx] : rotate === 180 ? [100 - fx, 100 - fy] : rotate === 270 ? [100 - fy, fx] : [fx, fy];
  return `${x}% ${y}%`;
}
