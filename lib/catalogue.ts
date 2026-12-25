// Normalisation d'un export catalogue (CSV Ecwid ou JSON). Module pur : aucun accès base ou réseau.
export type Feature = { label: string; value: string };
export type CatalogueItem = {
  externalId: string; name: string; sku: string | null; kind: string; description: string;
  features: Feature[]; price: number; compareAt: number | null; stock: number | null;
  images: string[]; categories: string[]; featured?: boolean;
};
export type RowIssue = { row: number; name: string; level: "error" | "warning"; message: string };
export type ParseResult = { items: CatalogueItem[]; issues: RowIssue[]; rows: number };

export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/[’`]/g, "'");
export const slugify = (s: string) =>
  fold(s).replace(/&/g, " et ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "article";

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const head = src.slice(0, src.indexOf("\n") + 1 || undefined);
  const sep = [";", ",", "\t"].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", laquo: "«", raquo: "»", hellip: "…", rsquo: "’", lsquo: "‘", ndash: "–", mdash: "—", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç", ecirc: "ê", oelig: "œ" };
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<li[^>]*>/gi, "\n• ").replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr|ul|ol)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(parseInt(n, 16), 0x10ffff)))
    .replace(/&(\w+);/g, (m, n) => ENT[n] ?? m)
    .replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

const LABELS: [RegExp, string][] = [
  [/^notes? (?:de )?t[eê]te$/, "Notes de tête"], [/^notes? (?:de )?c(?:oe|œ)ur$/, "Notes de cœur"], [/^notes? (?:de )?fond$/, "Notes de fond"],
  [/^famille olfactive$/, "Famille olfactive"], [/^genre$/, "Genre"], [/^contenance$|^format$/, "Contenance"],
  [/^concentration$/, "Concentration"], [/^type de parfum$/, "Type de parfum"], [/^collection$/, "Collection"],
];
/** Extrait la pyramide olfactive et les caractéristiques quand la description les énonce. */
export function extractFeatures(text: string): { description: string; features: Feature[] } {
  const split = text.replace(/([^\s\n•])\s*(?=(?:Notes? (?:de )?(?:t[êe]te|c(?:oe|œ)ur|fond)|Genre|Famille olfactive|PRÉSENTATION)\s*[:;])/gi, "$1\n");
  const features: Feature[] = [], rest: string[] = [];
  for (const line of split.split("\n")) {
    const m = /^•?\s*([^:;]{4,24}?)\s*[:;]\s*(.+)$/.exec(line);
    const label = m && LABELS.find(([re]) => re.test(m[1].trim().toLowerCase()))?.[1];
    if (m && label && m[2].length <= 160) {
      const v = m[2].trim().replace(/[.\s]+$/, "");
      const value = v === v.toUpperCase() ? v.toLowerCase() : v;
      if (!features.some((f) => f.label === label)) features.push({ label, value: value[0].toUpperCase() + value.slice(1) });
    } else rest.push(line);
  }
  const description = rest.join("\n")
    .replace(/^(description|présentation ?:?|pyramide olfactive ?:?|caractéristiques ?:?|notes olfactives)\s*$/gim, "")
    .replace(/([a-zéè»])\.(?=[A-ZÉÈÀL])/g, "$1. ").replace(/\n+(?=• )/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return { description, features };
}

/** Correspondance entre les catégories d'origine et l'arborescence de la nouvelle boutique. */
export const CATEGORY_TREE = [
  { name: "Parfums", description: "Eaux de parfum pour elle, pour lui et à partager.", children: ["Parfums pour homme", "Parfums pour femme", "Parfums unisexes"] },
  { name: "Lunettes", description: "Montures solaires, photochromiques et antireflet.", children: ["Lunettes pour homme", "Lunettes pour femme", "Photochromiques et antireflet"] },
  { name: "Bracelets", description: "Cuir, perles et métal, à porter seuls ou superposés.", children: [] },
  { name: "Bijoux et accessoires", description: "Montres, sacs et chaînes de cheville.", children: ["Montres", "Sacs et portefeuilles", "Chaînes de cheville"] },
  { name: "Bien-être", description: "La sélection Healthy by Be Just Glow Cosmetics.", children: [] },
] as const;
const CATEGORY_MAP: Record<string, string> = {
  "parfums pour homme": "Parfums pour homme", "parfums pour femme": "Parfums pour femme", "parfums unisex": "Parfums unisexes",
  "lunettes pour hommes": "Lunettes pour homme", "lunettes pour femmes": "Lunettes pour femme", "lunette photogrey & antireflet": "Photochromiques et antireflet",
  "bracelets": "Bracelets", "montres": "Montres", "sacs et portefeuilles": "Sacs et portefeuilles", "chainette pieds": "Chaînes de cheville",
  "healthy by be just glow cosmetics": "Bien-être",
};
const KIND: [RegExp, string][] = [[/^parfum/, "Parfum"], [/^lunette|^photochrom/, "Lunettes"], [/^bracelet/, "Bracelet"], [/^montre/, "Montre"], [/^sac/, "Sac"], [/^cha[iî]ne/, "Chaîne de cheville"], [/^bien/, "Bien-être"]];

const amount = (v: unknown): number | null => {
  const s = String(v ?? "").replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 && n < 1e9 ? Math.round(n) : NaN;
};

export function normalizeRows(records: Record<string, unknown>[]): ParseResult {
  const issues: RowIssue[] = [], items: CatalogueItem[] = [], seen = new Set<string>();
  records.forEach((r, i) => {
    const row = i + 2, name = htmlToText(String(r.name ?? "")).slice(0, 200);
    const issue = (level: RowIssue["level"], message: string) => issues.push({ row, name: name || "(sans nom)", level, message });
    if (!name) return issue("error", "Nom manquant : ligne ignorée");
    const price = amount(r.price);
    if (price === null || Number.isNaN(price)) return issue("error", "Prix absent ou illisible : ligne ignorée");
    const externalId = String(r.product_id ?? r.external_id ?? r.sku ?? "").trim() || `nom:${slugify(name)}`;
    if (seen.has(externalId)) return issue("error", "Doublon dans le fichier : ligne ignorée");
    seen.add(externalId);
    let compareAt = amount(r.recommended_price ?? r.compare_at);
    if (Number.isNaN(compareAt)) { issue("warning", "Ancien prix illisible : ignoré"); compareAt = null; }
    if (compareAt !== null && compareAt <= price) {
      if (compareAt > 0) issue("warning", `Ancien prix (${compareAt}) inférieur ou égal au prix de vente (${price}) : ancien prix ignoré`);
      compareAt = null;
    }
    let stock = amount(r.quantity ?? r.stock);
    if (Number.isNaN(stock)) { issue("warning", "Quantité illisible : stock non suivi"); stock = null; }
    const rawCats = [r.category1, r.category2, r.category3, ...(Array.isArray(r.categories) ? r.categories : [])].map((c) => String(c ?? "").trim()).filter(Boolean);
    const categories = [...new Set(rawCats.map((c) => CATEGORY_MAP[fold(c)] ?? c))];
    if (!categories.length) issue("warning", "Aucune catégorie : visible par la recherche seulement");
    const images = [r.image, ...(Array.isArray(r.images) ? r.images : [])].map((u) => String(u ?? "").trim()).filter((u) => /^https:\/\//.test(u));
    if (!images.length) issue("warning", "Aucune photographie");
    const { description, features } = extractFeatures(htmlToText(String(r.description ?? "")));
    items.push({
      externalId, name, sku: String(r.sku ?? "").trim() || null, description, features, price, compareAt, stock, images, categories,
      kind: categories.map((c) => KIND.find(([re]) => re.test(fold(c)))?.[1]).find(Boolean) ?? "",
      featured: r.featured === true,
    });
  });
  return { items, issues, rows: records.length };
}

export function parseCatalogue(text: string, format: "csv" | "json"): ParseResult {
  if (format === "json") {
    const data = JSON.parse(text);
    const list = Array.isArray(data) ? data : data?.products ?? data?.items;
    if (!Array.isArray(list)) throw new Error("Le JSON doit contenir une liste de produits.");
    return normalizeRows(list);
  }
  const [head, ...rows] = parseCsv(text);
  if (!head?.includes("name") || !head.includes("price")) throw new Error("Colonnes « name » et « price » introuvables dans l'en-tête du CSV.");
  return normalizeRows(rows.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ""]))));
}
