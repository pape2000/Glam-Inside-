/** Boutique 3D : réglages, règles communes au serveur, à la page d'accueil et au gestionnaire. */
export type Teintes = { fond: string; texte: string };
export type Boutique3D = {
  /** Interrupteur général : éteint, l'adresse /boutique-3d et ses données ne répondent plus, et les boutons disparaissent. */ actif: boolean;
  /** Accès depuis le site : bouton de « La maison », section de présentation. */ maison: boolean; vitrine: boolean;
  /** Boutons « Ouvrir la boutique ». */ fond: string; texte: string; style: "plein" | "contour"; forme: "signature" | "arrondi" | "droit";
  /** Boutons des fiches, dans la boutique 3D. */ ajouter: boolean; acheter: boolean; fiche: boolean; ajout: Teintes; achat: Teintes;
};
export const LIBELLE = "Ouvrir la boutique";
export const ADRESSE_3D = "/boutique-3d";
export const BOUTIQUE_3D: Boutique3D = { actif: true, maison: true, vitrine: true, fond: "#f39ac4", texte: "#0a0a0a", style: "plein", forme: "signature", ajouter: true, acheter: true, fiche: true, ajout: { fond: "#e8b54a", texte: "#2a0f1c" }, achat: { fond: "#2a0f1c", texte: "#ffffff" } };
const hex = (v: unknown, d: string) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : d);
export function cleanBoutique3D(x: unknown): Boutique3D {
  const o = (x ?? {}) as Record<string, unknown>, d = BOUTIQUE_3D, oui = (k: "actif" | "maison" | "vitrine" | "ajouter" | "acheter" | "fiche") => (typeof o[k] === "boolean" ? (o[k] as boolean) : d[k]), t = (k: "ajout" | "achat") => { const c = (o[k] ?? {}) as Record<string, unknown>; return { fond: hex(c.fond, d[k].fond), texte: hex(c.texte, d[k].texte) }; };
  return { actif: oui("actif"), maison: oui("maison"), vitrine: oui("vitrine"), fond: hex(o.fond, d.fond), texte: hex(o.texte, d.texte), style: o.style === "contour" ? "contour" : "plein", forme: o.forme === "arrondi" || o.forme === "droit" ? o.forme : "signature", ajouter: oui("ajouter"), acheter: oui("acheter"), fiche: oui("fiche"), ajout: t("ajout"), achat: t("achat") };
}
/** Produits exposés (identifiants du catalogue). Nom, prix, stock et photos viennent toujours de la base. */
export const EXPOSES = [6, 15, 19, 26, 27, 28, 35, 41, 43, 47, 50, 54, 55, 64, 65, 81, 83, 90, 93, 95, 101, 103, 107, 113, 114, 117, 119, 127, 130, 131, 133, 139, 145, 159, 173, 174, 179, 182, 186, 189, 191, 204, 205, 210, 212, 214, 215, 217, 219, 229, 240, 241, 242, 247, 254, 272, 273, 276, 278, 280, 287, 296, 297, 306, 307, 311, 312, 315, 323, 329, 335, 353, 355, 356, 357, 359, 366, 367, 369, 376, 393, 400, 406, 411, 414, 416, 422, 424, 426, 431, 432, 433, 441, 442, 444, 445, 447, 450, 454];
