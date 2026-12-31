// Bibliothèque de sections : décrit chaque modèle et ses champs. Partagé par l'éditeur et le rendu.
export type Field =
  | { key: string; label: string; kind: "text" | "textarea" | "link" | "image"; hint?: string }
  | { key: string; label: string; kind: "select"; options: [string, string][]; hint?: string }
  | { key: string; label: string; kind: "number"; min: number; max: number; unit?: string; hint?: string }
  | { key: string; label: string; kind: "boolean" | "products" | "category" | "categories" | "color"; hint?: string; max?: number }
  | { key: string; label: string; kind: "list"; fields: Field[]; max: number; empty: Record<string, unknown>; hint?: string };
export type SectionType = { type: string; name: string; about: string; fields: Field[]; defaults: Record<string, unknown> };
export type Section = { id: string; type: string; name: string; content: Record<string, unknown>; enabled: boolean };

export const THEMES: [string, string][] = [["blanc", "Blanc"], ["ivoire", "Ivoire"], ["noir", "Noir"], ["perso", "Couleurs personnalisées"]];
export const STYLE_FIELDS: Field[] = [
  { key: "theme", label: "Ambiance", kind: "select", options: THEMES },
  { key: "bg", label: "Couleur de fond", kind: "color", hint: "Utilisée avec l'ambiance « Couleurs personnalisées »." },
  { key: "fg", label: "Couleur du texte", kind: "color", hint: "Utilisée avec l'ambiance « Couleurs personnalisées »." },
  { key: "padTop", label: "Marge haute", kind: "number", min: 0, max: 200, unit: "px" },
  { key: "padBottom", label: "Marge basse", kind: "number", min: 0, max: 200, unit: "px" },
];
const T: Field = { key: "title", label: "Titre", kind: "text" }, X: Field = { key: "text", label: "Texte", kind: "textarea" };
const B: Field[] = [{ key: "button", label: "Texte du bouton", kind: "text", hint: "Laissez vide pour retirer le bouton." }, { key: "link", label: "Lien du bouton", kind: "link", hint: "Exemple : /collections/parfums. Écrivez « whatsapp » pour ouvrir une conversation." }];
const L = (max: number): Field => ({ key: "limit", label: "Nombre de produits", kind: "number", min: 2, max });
const SIDE: Field = { key: "side", label: "Position de l'image", kind: "select", options: [["gauche", "À gauche"], ["droite", "À droite"]] };
const LAY: Field = { key: "layout", label: "Mise en page", kind: "select", options: [["grille", "Grille régulière"], ["editoriale", "Éditoriale : une grande pièce et quatre petites"], ["vitrine", "Vitrine : le texte à gauche, les pièces décalées à droite"], ["liste", "Paravent : six panneaux, celui qu'on touche s'ouvre en grand"], ["defile", "Vitrine en mouvement : photos au même format, bord à bord"]] };
const PIC: Field = { key: "image", label: "Image", kind: "image" };
const PRODS: Field = { key: "products", label: "Produits choisis", kind: "products" };
const FOCUS: Field[] = [{ key: "zoom", label: "Zoom", kind: "number", min: 100, max: 220, unit: "%" }, { key: "fx", label: "Cadrage horizontal", kind: "number", min: 0, max: 100, unit: "%" }, { key: "fy", label: "Cadrage vertical", kind: "number", min: 0, max: 100, unit: "%" }];
const PIECES: Field = { key: "pieces", label: "Photographies de la vitrine", kind: "list", max: 14, empty: { product: [], image: null, zoom: 100, fx: 50, fy: 50 }, hint: "Utilisées par la mise en page « Vitrine en mouvement ». Vide : vos produits à prix réduit. Le format affiché est 4 sur 5.",
  fields: [{ key: "product", label: "Produit", kind: "products", max: 1, hint: "Donne le nom, le prix et le lien." }, { ...PIC, hint: "Facultatif. Remplace la photo du produit, dans cette section seulement." } as Field, ...FOCUS] };

export const SECTION_TYPES: SectionType[] = [
  { type: "hero", name: "Grande bannière", about: "La couverture vidéo, bord à bord et sans texte. Si la vidéo est désactivée, un titre et trois produits la remplacent.", fields: [T, X, ...B, { key: "button2", label: "Second bouton", kind: "text" }, { key: "link2", label: "Lien du second bouton", kind: "link" }, { ...PIC, hint: "Une image remplace la couverture vidéo et les produits." }, { ...PRODS, hint: "Trois au plus. Affichés seulement si la couverture vidéo est désactivée." }, { key: "height", label: "Hauteur", kind: "number", min: 50, max: 100, unit: "% de l'écran" }], defaults: { title: "Votre titre", text: "", button: "Découvrir", link: "/collections", products: [], theme: "ivoire", height: 85 } },
  { type: "carousel", name: "Carrousel principal", about: "Plusieurs images plein écran que le visiteur fait défiler.", fields: [{ key: "slides", label: "Vues", kind: "list", max: 6, empty: { title: "Nouvelle vue", text: "", button: "", link: "", image: null }, fields: [PIC, T, X, ...B] }, { key: "height", label: "Hauteur", kind: "number", min: 40, max: 100, unit: "% de l'écran" }], defaults: { slides: [], height: 75, theme: "noir", padTop: 0, padBottom: 0 } },
  { type: "products", name: "Collection de produits", about: "Une catégorie ou une sélection faite à la main.", fields: [T, X, { key: "category", label: "Catégorie", kind: "category" }, { ...PRODS, hint: "Remplace la catégorie si vous choisissez des produits." }, L(24), LAY, { key: "onlyAvailable", label: "Masquer les produits épuisés", kind: "boolean" }, ...B], defaults: { title: "Une sélection", text: "", category: null, products: [], limit: 8, onlyAvailable: true, theme: "blanc" } },
  { type: "new", name: "Nouveautés", about: "Les derniers produits publiés, automatiquement.", fields: [T, X, L(24), LAY, ...B], defaults: { title: "Dernières arrivées", text: "", limit: 6, layout: "liste", theme: "blanc" } },
  { type: "bestsellers", name: "Meilleures ventes", about: "Classement selon les ventes réelles, complété jusqu'à quatre par les produits les plus consultés. Masquée tant que trois produits n'ont pas été vendus, sauf si vous choisissez vous-même.", fields: [T, X, PRODS, L(12), ...B], defaults: { title: "Les plus demandés", text: "", products: [], limit: 4, theme: "ivoire" } },
  { type: "promotions", name: "Promotions", about: "Vos plus belles photographies en vitrine, ou les produits à prix réduit.", fields: [T, X, LAY, PIECES, L(24), ...B], defaults: { title: "La sélection précieuse", text: "", limit: 8, layout: "defile", pieces: [], button: "Voir toute la sélection", link: "/promotions", theme: "noir" } },
  { type: "categories", name: "Catégories", about: "Les univers de la boutique, en images.", fields: [T, X, { key: "categories", label: "Catégories", kind: "categories", hint: "Aucune sélection : toutes les catégories principales." }], defaults: { title: "Les univers", text: "", categories: [], theme: "blanc" } },
  { type: "brand", name: "Présentation de la marque", about: "Un texte de marque et une image.", fields: [T, X, PIC, { ...PRODS, hint: "Sans image, la photo du premier produit est utilisée." }, ...B], defaults: { title: "La maison", text: "", image: null, products: [], theme: "ivoire" } },
  { type: "boutique3d", name: "Boutique 3D", about: "La présentation de la boutique 3D et son bouton d'entrée. Ses réglages sont dans Sections, onglet « Boutique 3D ».", fields: [T, X, { ...PIC, hint: "Sans image, une vue de la boutique 3D est affichée." }, SIDE], defaults: { title: "Entrez dans la boutique", text: "", image: null, side: "gauche", theme: "noir" } },
  { type: "gallery", name: "Galerie d'images", about: "Une mosaïque de deux à huit images.", fields: [T, { key: "images", label: "Images", kind: "list", max: 8, empty: { image: null, caption: "", link: "" }, fields: [PIC, { key: "caption", label: "Légende", kind: "text" }, { key: "link", label: "Lien", kind: "link" }] }], defaults: { title: "", images: [], theme: "blanc" } },
  { type: "testimonials", name: "Témoignages", about: "Des avis de vrais clients, avec leur accord.", fields: [T, { key: "items", label: "Avis", kind: "list", max: 9, empty: { quote: "", author: "" }, fields: [{ key: "quote", label: "Avis", kind: "textarea" }, { key: "author", label: "Prénom ou ville", kind: "text" }] }], defaults: { title: "Ils nous ont écrit", items: [], theme: "ivoire" } },
  { type: "newsletter", name: "Newsletter", about: "Un formulaire d'inscription. Les adresses sont enregistrées et téléchargeables ici.", fields: [T, X, { key: "button", label: "Texte du bouton", kind: "text" }], defaults: { title: "Les arrivages, avant tout le monde", text: "", button: "S'inscrire", theme: "noir" } },
  { type: "editorial", name: "Section éditoriale", about: "Une grande image et un récit, côte à côte.", fields: [T, X, PIC, { ...PRODS, hint: "Sans image, la photo du premier produit est utilisée." }, SIDE, ...B], defaults: { title: "Une histoire", text: "", image: null, products: [], side: "gauche", theme: "noir" } },
  { type: "featured", name: "Produits vedettes", about: "Les produits marqués « vedette » dans le catalogue.", fields: [T, X, L(12), ...B], defaults: { title: "Nos vedettes", text: "", limit: 4, theme: "blanc" } },
  { type: "banners", name: "Bannières secondaires", about: "Une à trois bannières cliquables.", fields: [{ key: "items", label: "Bannières", kind: "list", max: 3, empty: { image: null, title: "", link: "/collections" }, fields: [PIC, T, { key: "link", label: "Lien", kind: "link" }] }], defaults: { items: [], theme: "blanc" } },
  { type: "reassurance", name: "Engagements", about: "Livraison, paiement, service : trois ou quatre phrases courtes.", fields: [{ key: "items", label: "Engagements", kind: "list", max: 4, empty: { title: "", text: "" }, fields: [T, { key: "text", label: "Précision", kind: "text" }] }], defaults: { items: [], theme: "ivoire" } },
];
/** Modèles proposés à l'ajout. La boutique 3D n'a que ses deux accès : elle ne s'ajoute pas une seconde fois. */
export const MODELES = SECTION_TYPES.filter((t) => t.type !== "boutique3d");
export const sectionType = (t: string) => SECTION_TYPES.find((s) => s.type === t);

/** Un lien de section est interne, WhatsApp ou https. Tout autre schéma est écarté. */
export const safeLink = (v: unknown) => { const s = String(v ?? "").trim(); return /^\/(?!\/)/.test(s) || s === "whatsapp" || /^https:\/\//i.test(s) ? s.slice(0, 500) : ""; };
/** Apostrophe typographique : « l'été » devient « l’été ». */
export const typo = (s: string) => s.replace(/(\p{L})'(?=\p{L})/gu, "$1’");
const UUID = /^[0-9a-f-]{36}$/;
/** Ne conserve que les champs connus, avec le bon type : aucun HTML ni code n'est accepté. */
export function cleanContent(fields: Field[], raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const ids = (v: unknown, n: number) => (Array.isArray(v) ? [...new Set(v.map(Number).filter((x) => Number.isSafeInteger(x) && x > 0))].slice(0, n) : []);
  for (const f of fields) {
    const v = raw[f.key];
    if (f.kind === "text") out[f.key] = typo(String(v ?? "").slice(0, 200));
    else if (f.kind === "textarea") out[f.key] = typo(String(v ?? "").slice(0, 3000));
    else if (f.kind === "link") out[f.key] = safeLink(v);
    else if (f.kind === "image") out[f.key] = UUID.test(String(v)) ? v : null;
    else if (f.kind === "select") out[f.key] = f.options.some(([o]) => o === v) ? v : f.options[0][0];
    else if (f.kind === "number") out[f.key] = v === undefined || v === null || v === "" || !Number.isFinite(Number(v)) ? null : Math.min(f.max, Math.max(f.min, Math.round(Number(v))));
    else if (f.kind === "boolean") out[f.key] = v === true;
    else if (f.kind === "color") out[f.key] = /^#[0-9a-f]{6}$/i.test(String(v)) ? v : "";
    else if (f.kind === "products") out[f.key] = ids(v, f.max ?? 24);
    else if (f.kind === "categories") out[f.key] = ids(v, 12);
    else if (f.kind === "category") out[f.key] = ids([v], 1)[0] ?? null;
    else if (f.kind === "list") out[f.key] = Array.isArray(v) ? v.slice(0, f.max).map((x) => cleanContent(f.fields, (x ?? {}) as Record<string, unknown>)) : [];
  }
  return out;
}
