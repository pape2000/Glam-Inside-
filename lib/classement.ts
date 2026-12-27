import type { Section } from "./section-types";
/** Produits placés à la main dans une section, depuis leur fiche : numéro de section → produits, le dernier choisi en tête. */
export type Placements = Record<string, number[]>;
export type Emplacement = { id: string; titre: string; nom: string; /** Nombre de produits montrés, ou null si la section les montre tous. */ places: number | null; /** Produits déjà choisis dans l'éditeur de la section elle-même. */ fixes: number[] };
const TYPES = ["products", "new", "bestsellers", "promotions", "featured"];
type C = { title?: string; layout?: string; limit?: number | null; products?: number[]; pieces?: { product?: number[]; image?: string | null }[] };
export const placesDe = (c: C) => (c.layout === "editoriale" ? 5 : c.layout === "liste" ? 6 : c.layout === "defile" ? Math.max(6, c.limit ?? 8) : Math.min(c.limit ?? 8, 24));
/** Seules les sections publiées, actives et qui montrent des produits. La liste vient de la page d'accueil en ligne : rien n'est écrit à la main. */
export const emplacements = (publiees: Section[]): Emplacement[] => publiees.filter((s) => s.enabled && TYPES.includes(s.type)).map((s) => {
  const c = s.content as C, vitrine = s.type === "promotions" && c.layout === "defile" && !!c.pieces?.length, fixes = s.type === "promotions" ? (vitrine ? c.pieces!.flatMap((x) => x.product ?? []) : []) : ["products", "bestsellers"].includes(s.type) ? c.products ?? [] : [];
  return { id: String(s.id), titre: c.title || s.name, nom: s.name, places: vitrine || fixes.length ? null : placesDe(c), fixes };
});
export function cleanPlacements(x: unknown): Placements {
  const o: Placements = {}; if (!x || typeof x !== "object" || Array.isArray(x)) return o;
  for (const [k, v] of Object.entries(x)) if (/^[0-9a-f-]{36}$/.test(k) && Array.isArray(v)) { const l = [...new Set(v.map(Number).filter((n) => Number.isSafeInteger(n) && n > 0))].slice(0, 24); if (l.length) o[k] = l; }
  return o;
}
/** Nouvelles places d'un produit. Les sections absentes de « ouvertes » ne sont pas touchées ; un produit déjà placé garde son rang. */
export function placer(avant: Placements, produit: number, choix: string[], ouvertes: string[]): Placements {
  const o = { ...avant };
  for (const s of ouvertes) { const l = o[s] ?? []; o[s] = choix.includes(s) ? (l.includes(produit) ? l : [produit, ...l]) : l.filter((x) => x !== produit); }
  return cleanPlacements(o);
}
/** Ajoute à une section les produits placés depuis leur fiche. Dans la vitrine de photos, chacun devient une pièce. */
export function avecPlacements(s: Section, p: Placements): Section {
  const pins = p[String(s.id)]; if (!pins?.length || !TYPES.includes(s.type)) return s;
  const c = s.content as C, libres = (c.pieces ?? []).filter((x) => !pins.includes(x.product?.[0] ?? 0));
  return { ...s, content: { ...s.content, pins, ...(s.type === "promotions" && c.layout === "defile" && c.pieces?.length ? { pieces: [...pins.map((id) => ({ product: [id], image: c.pieces!.find((x) => x.product?.[0] === id)?.image ?? null })), ...libres] } : {}) } };
}
