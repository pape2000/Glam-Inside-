"use server";
import { TONES } from "@/components/ui";
import { act, bool, idList, int, json, str, type Result } from "@/lib/action";
import { logActivity } from "@/lib/auth";
import { ShopError } from "@/lib/cart";
import { fold, parseCatalogue, slugify, type Feature } from "@/lib/catalogue";
import { sql, type Tx } from "@/lib/db";
import { cleanPlacements, emplacements, placer } from "@/lib/classement";
import type { Section } from "@/lib/section-types";
import { importCatalogue, type ImportReport } from "@/lib/import-catalogue";
import { adopt, removeMediaIfUnused, storageReady, storeUpload } from "@/lib/media";

const freeSlug = async (table: "products" | "categories" | "tags", base: string, id = 0) => {
  const taken = new Set((await sql`select slug from ${sql(table)} where slug like ${`${base}%`} and id <> ${id}`).map((r) => r.slug));
  let s = base; for (let n = 2; taken.has(s); n++) s = `${base}-${n}`; return s;
};
export const uploadMedia = async (f: FormData): Promise<Result> => act(async () => {
  const file = f.get("file"); if (!(file instanceof File)) throw new ShopError("Aucun fichier reçu.");
  return { ok: "Image ajoutée.", id: await storeUpload(Buffer.from(await file.arrayBuffer()), str(f, "alt", 200)) };
});
export type MediaHit = { id: string; label: string; width: number; height: number };
/** Photothèque : toutes les photos déjà envoyées, retrouvées par le nom du produit. */
export async function listMedia(q: string, page = 0): Promise<{ items: MediaHit[]; more: boolean }> {
  const { requireAdmin } = await import("@/lib/auth"); await requireAdmin();
  const words = fold(String(q)).split(/\s+/).filter(Boolean).slice(0, 5).map((w) => `%${w.replace(/[\\%_]/g, "\\$&")}%`), n = 40, off = Math.max(0, Math.min(200, Math.floor(Number(page)) || 0)) * n;
  const r = await sql`select m.id, coalesce(m.width, 0) width, coalesce(m.height, 0) height, coalesce(c.name, nullif(m.alt, ''), 'Image envoyée') label from media m left join lateral (select product_id from product_images where media_id = m.id order by product_id limit 1) i on true left join product_cards c on c.id = i.product_id
    where m.storage_key is not null ${words.length ? sql`and (c.search_text like all(${words}) or (c.id is null and lower(m.alt) like all(${words})))` : sql``} order by (c.id is null) desc, m.created_at desc, c.name, m.id limit ${n + 1} offset ${off}`;
  return { items: r.slice(0, n).map((x) => ({ id: x.id, label: x.label, width: x.width, height: x.height })), more: r.length > n };
}
const publishedSections = async (tx: Tx) => ((await tx`select snapshot from section_publications order by id desc limit 1`)[0]?.snapshot ?? []) as Section[];
type VariantIn = { id?: number; name: string; price: string | number | null; stock: string | number | null; sku?: string; active: boolean; values?: number[] };
const optInt = (v: unknown, label: string) => { const s = String(v ?? "").replace(/\s/g, ""); if (!s) return null; const n = Number(s); if (!Number.isSafeInteger(n) || n < 0 || n > 1e9) throw new ShopError(`${label} : saisissez un nombre entier.`); return n; };

export const saveProduct = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const id = int(f, "id", "Produit"), name = str(f, "name");
  if (!name) throw new ShopError("Donnez un nom au produit.");
  const regular = int(f, "price", "Prix", { required: true })!, promo = int(f, "promo", "Prix promotionnel");
  if (promo !== null && promo >= regular) throw new ShopError("Le prix promotionnel doit être inférieur au prix normal.");
  const status = str(f, "status"); if (!["draft", "published", "sold_out", "disabled"].includes(status)) throw new ShopError("Choisissez un état valide.");
  const stock = int(f, "stock", "Quantité"), kind = str(f, "kind", 60);
  // La référence n'est plus demandée : une référence déjà enregistrée reste en place et continue d'aider la recherche.
  const sku = id ? ((await sql`select sku from products where id = ${id}`)[0]?.sku as string | null) ?? null : null;
  const features = json<Feature[]>(f, "features", []).filter((x) => x.label?.trim() && x.value?.trim()).slice(0, 30).map((x) => ({ label: String(x.label).trim().slice(0, 80), value: String(x.value).trim().slice(0, 400) }));
  const cats = idList(json(f, "categories", [])), tags = idList(json(f, "tags", [])), images = json<{ id: string; alt: string }[]>(f, "images", []).filter((i) => /^[0-9a-f-]{36}$/.test(i.id)).slice(0, 20);
  const variants = json<VariantIn[]>(f, "variants", []).map((v) => ({ ...v, values: idList(v.values, 8) })).filter((v) => v.values.length || v.name?.trim()).slice(0, 60);
  // Le nom d'une variante à options vient de ses valeurs, jamais du navigateur.
  const vals = new Map((await sql`select v.id, v.name, v.type_id, row_number() over (order by t.position, t.id, v.position)::int ord from option_values v join option_types t on t.id = v.type_id where v.id = any(${variants.flatMap((v) => v.values)}::bigint[])`).map((r) => [r.id as number, r]));
  for (const v of variants) if (v.values.length) {
    const l = v.values.map((x) => vals.get(x)); if (l.some((x) => !x)) throw new ShopError("Une option n'existe plus. Rechargez la page."); if (new Set(l.map((x) => x!.type_id)).size !== l.length) throw new ShopError("Une variante ne peut avoir qu'une valeur par type.");
    v.name = l.sort((x, y) => x!.ord - y!.ord).map((x) => x!.name).join(" · ");
  }
  const names = variants.map((v) => v.name.trim().toLowerCase()), twice = names.find((n, i) => names.indexOf(n) !== i); if (twice) throw new ShopError(`Deux variantes portent le même nom : « ${twice} ».`);
  const catNames = cats.length ? (await sql`select name from categories where id = any(${cats})`).map((c) => c.name) : [];
  const v = { name, kind, description: str(f, "description", 12000), features: sql.json(features), price: promo ?? regular, compare_at: promo !== null ? regular : null, stock, status, featured: bool(f, "featured"), search_text: fold([name, kind, ...catNames, sku ?? ""].join(" ")) };
  const wanted = slugify(str(f, "slug") || name), slug = await freeSlug("products", wanted, id ?? 0);
  const { pid, dropped } = await sql.begin(async (tx) => {
    let pid = id;
    if (pid) {
      const r = await tx`update products set ${tx({ ...v, slug } as never)}, updated_at = now(), published_at = case when ${status} = 'published' and status = 'draft' and published_at is null then now() else published_at end where id = ${pid} returning id`;
      if (!r.length) throw new ShopError("Produit introuvable.");
    } else pid = (await tx`insert into products ${tx({ ...v, slug, published_at: status === "published" ? new Date() : null } as never)} returning id`)[0].id as number;
    await tx`delete from product_categories where product_id = ${pid}`; if (cats.length) await tx`insert into product_categories ${tx(cats.map((c) => ({ product_id: pid!, category_id: c })))}`;
    await tx`delete from product_tags where product_id = ${pid}`; if (tags.length) await tx`insert into product_tags ${tx(tags.map((t) => ({ product_id: pid!, tag_id: t })))}`;
    const before = (await tx`delete from product_images where product_id = ${pid} returning media_id`).map((r) => r.media_id as string);
    if (images.length) { await tx`insert into product_images ${tx(images.map((m, position) => ({ product_id: pid!, media_id: m.id, position })))}`; for (const m of images) await tx`update media set alt = ${String(m.alt ?? "").slice(0, 200) || name} where id = ${m.id}`; }
    const keep = variants.map((x) => Number(x.id)).filter(Boolean);
    await tx`delete from product_variants where product_id = ${pid} and not (id = any(${keep}::bigint[]))`;
    for (const [position, x] of variants.entries()) {
      const row = { name: x.name.trim().slice(0, 120), price: optInt(x.price, `Prix de « ${x.name} »`), stock: optInt(x.stock, `Stock de « ${x.name} »`), sku: String(x.sku ?? "").trim().slice(0, 80) || null, active: x.active !== false, position };
      const [vr] = x.id ? await tx`update product_variants set ${tx(row)} where id = ${Number(x.id)} and product_id = ${pid} returning id` : await tx`insert into product_variants ${tx({ ...row, product_id: pid! })} returning id`;
      if (!vr) throw new ShopError("Une variante n'existe plus. Rechargez la page.");
      await tx`delete from variant_values where variant_id = ${vr.id}`; if (x.values.length) await tx`insert into variant_values ${tx(x.values.map((value_id) => ({ variant_id: vr.id, value_id })))}`;
    }
    if (f.has("sections")) {
      const ouvertes = emplacements(await publishedSections(tx)).map((e) => e.id), choix = json<unknown[]>(f, "sections", []).map(String).filter((s) => ouvertes.includes(s));
      await tx`insert into settings (key, value) values ('placements', '{}') on conflict (key) do nothing`; const [s] = await tx`select value from settings where key = 'placements' for update`;
      await tx`update settings set value = ${tx.json(placer(cleanPlacements(s.value), pid!, choix, ouvertes))} where key = 'placements'`;
    }
    return { pid: pid!, dropped: before.filter((m) => !images.some((i) => i.id === m)) };
  });
  for (const m of dropped) await removeMediaIfUnused(m);
  await logActivity(a, id ? "modification" : "création", "produit", pid, name);
  return { ok: status === "draft" ? "Brouillon enregistré. Il n'est pas visible sur la boutique." : status === "published" ? (id ? "Produit enregistré, en ligne sur la boutique." : "Produit publié sur la boutique.") : "Produit enregistré.", id: pid };
});

/** Archiver, désactiver, supprimer ou réactiver : aucune donnée n'est perdue, l'état précédent est mémorisé. */
export const moveProducts = async (ids: number[], to: "archived" | "disabled" | "deleted" | "sold_out" | "published" | "reactivate"): Promise<Result> => act(async (a) => {
  const list = idList(ids); if (!list.length) throw new ShopError("Sélectionnez au moins un produit.");
  if (to === "reactivate") {
    const r = await sql`update products set status = case when previous_status in ('published','sold_out','draft') then previous_status else 'published' end, previous_status = null, updated_at = now() where id = any(${list}) and status in ('archived','disabled','deleted','sold_out') returning name, status`;
    await logActivity(a, "réactivation", "produit", list.join(",")); return r.length === 1 ? `${r[0].name} est de nouveau ${r[0].status === "published" ? "en vente" : "disponible dans le catalogue"}.` : `${r.length} produits réactivés.`;
  }
  if (!["archived", "disabled", "deleted", "sold_out", "published"].includes(to)) throw new ShopError("Action inconnue.");
  const n = (await sql`update products set previous_status = case when status in ('published','sold_out','draft') then status else previous_status end, status = ${to}, published_at = case when ${to} = 'published' and status = 'draft' and published_at is null then now() else published_at end, updated_at = now() where id = any(${list}) and status <> ${to} returning id`).length;
  await logActivity(a, to, "produit", list.join(","));
  return `${n} produit${n > 1 ? "s" : ""} ${{ archived: "archivé", disabled: "désactivé", deleted: "placé dans la corbeille", sold_out: "marqué épuisé", published: "publié" }[to]}${n > 1 && to !== "deleted" ? "s" : ""}.`;
});
export const destroyProduct = async (id: number, confirm: string): Promise<Result> => act(async (a) => {
  const [p] = await sql`select name, status from products where id = ${Number(id)}`;
  if (!p) throw new ShopError("Produit introuvable.");
  if (p.status !== "deleted") throw new ShopError("Placez d'abord ce produit dans la corbeille.");
  if (confirm.trim() !== p.name) throw new ShopError("Le nom saisi ne correspond pas.");
  const media = (await sql`select media_id from product_images where product_id = ${Number(id)}`).map((r) => r.media_id as string);
  await sql`delete from products where id = ${Number(id)}`; for (const m of media) await removeMediaIfUnused(m);
  await logActivity(a, "suppression définitive", "produit", id, p.name); return `${p.name} est supprimé définitivement.`;
});
export const duplicateProduct = async (id: number): Promise<Result> => act(async (a) => {
  const [p] = await sql`select * from products where id = ${Number(id)}`; if (!p) throw new ShopError("Produit introuvable.");
  const name = `${p.name} (copie)`.slice(0, 200), slug = await freeSlug("products", slugify(name));
  const nid = await sql.begin(async (tx) => {
    const [n] = await tx`insert into products (slug, name, sku, kind, description, features, price, compare_at, stock, status, search_text) select ${slug}, ${name}, null, kind, description, features, price, compare_at, stock, 'draft', search_text from products where id = ${p.id} returning id`;
    await tx`insert into product_images select ${n.id}, media_id, position from product_images where product_id = ${p.id}`; await tx`insert into product_categories select ${n.id}, category_id from product_categories where product_id = ${p.id}`;
    await tx`insert into product_tags select ${n.id}, tag_id from product_tags where product_id = ${p.id}`; for (const v of await tx`select id from product_variants where product_id = ${p.id} order by position, id`) { const [c] = await tx`insert into product_variants (product_id, name, price, stock, position, active) select ${n.id}, name, price, stock, position, active from product_variants where id = ${v.id} returning id`; await tx`insert into variant_values select ${c.id}, value_id from variant_values where variant_id = ${v.id}`; }
    return n.id as number;
  });
  await logActivity(a, "duplication", "produit", nid, name); return { ok: "Copie créée en brouillon.", id: nid };
});

export const saveCategory = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const id = int(f, "id", "Catégorie"), name = str(f, "name", 120), parent_id = int(f, "parent_id", "Catégorie parente"), image = str(f, "image_id", 36);
  if (!name) throw new ShopError("Donnez un nom à la catégorie.");
  if (parent_id) {
    const [p] = await sql`select parent_id from categories where id = ${parent_id}`;
    if (!p || p.parent_id || parent_id === id) throw new ShopError("Choisissez une catégorie principale comme parente.");
    if (id && (await sql`select 1 from categories where parent_id = ${id}`).length) throw new ShopError("Cette catégorie contient des sous-catégories : elle doit rester principale.");
  }
  const v = { name, slug: await freeSlug("categories", slugify(str(f, "slug") || name), id ?? 0), description: str(f, "description", 600), parent_id, image_id: image || null, active: bool(f, "active") };
  if (id) await sql`update categories set ${sql(v)} where id = ${id}`; else await sql`insert into categories ${sql(v)}`;
  if (!id) await sql`update categories set position = (select coalesce(max(position), 0) + 1 from categories) where slug = ${v.slug}`;
  await logActivity(a, id ? "modification" : "création", "catégorie", id ?? "", name); return "Catégorie enregistrée.";
});
export const deleteCategory = async (id: number): Promise<Result> => act(async (a) => { await sql`delete from categories where id = ${Number(id)}`; await logActivity(a, "suppression", "catégorie", id); return "Catégorie supprimée. Ses produits restent dans le catalogue."; });
export const toggleCategory = async (id: number): Promise<Result> => act(async () => { const [c] = await sql`update categories set active = not active where id = ${Number(id)} returning active`; return c?.active ? "Catégorie affichée." : "Catégorie masquée."; });
const TABLES = { categories: "categories", tags: "tags", social_links: "social_links", delivery_zones: "delivery_zones", option_types: "option_types" } as const;
export const reorder = async (table: keyof typeof TABLES, ids: number[]): Promise<Result> => act(async () => {
  if (!Object.hasOwn(TABLES, table)) throw new ShopError("Liste inconnue.");
  await sql`update ${sql(TABLES[table])} t set position = o.ord from unnest(${idList(ids)}::bigint[]) with ordinality o(id, ord) where t.id = o.id`; return "Ordre enregistré.";
});
export const saveTag = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const id = int(f, "id", "Étiquette"), name = str(f, "name", 40); if (!name) throw new ShopError("Donnez un nom à l'étiquette.");
  const picked = str(f, "tone", 20), free = str(f, "custom", 7).toLowerCase(), tone = picked === "libre" ? free : picked;
  if (!Object.hasOwn(TONES, tone) && !/^#[0-9a-f]{6}$/.test(tone)) throw new ShopError("Choisissez une couleur.");
  const v = { name, slug: await freeSlug("tags", slugify(name), id ?? 0), tone };
  let tid = id; if (id) await sql`update tags set ${sql(v)} where id = ${id}`; else tid = (await sql`insert into tags ${sql(v)} returning id`)[0].id;
  const products = idList(json(f, "products", []));
  await sql.begin(async (tx) => { await tx`delete from product_tags where tag_id = ${tid}`; if (products.length) await tx`insert into product_tags ${tx(products.map((p) => ({ product_id: p, tag_id: tid! })))}`; });
  await logActivity(a, id ? "modification" : "création", "étiquette", tid!, name); return "Étiquette enregistrée.";
});
export const deleteTag = async (id: number): Promise<Result> => act(async (a) => { await sql`delete from tags where id = ${Number(id)}`; await logActivity(a, "suppression", "étiquette", id); return "Étiquette supprimée."; });

export const savePromotion = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const id = int(f, "id", "Promotion"), automatic = str(f, "mode") === "auto", kind = str(f, "kind") === "fixed" ? "fixed" : "percent";
  const code = automatic ? null : str(f, "code", 40).toUpperCase(); if (!automatic && !/^[A-Z0-9_-]{3,40}$/.test(code!)) throw new ShopError("Le code doit contenir 3 caractères ou plus : lettres, chiffres, tiret.");
  const date = (k: string) => { const s = str(f, k); if (!s) return null; const d = new Date(`${s}:00Z`); if (Number.isNaN(+d)) throw new ShopError("Date invalide."); return d; };
  const starts_at = date("starts_at"), ends_at = date("ends_at"); if (starts_at && ends_at && ends_at <= starts_at) throw new ShopError("La date de fin doit suivre la date de début.");
  const include = idList(json(f, "include", [])), exclude = idList(json(f, "exclude", [])).filter((x) => !include.includes(x)), cats = idList(json(f, "categories", [])), applies_to = str(f, "applies_to") === "selection" ? "selection" : "all";
  if (applies_to === "selection" && !include.length && !cats.length) throw new ShopError("Choisissez au moins un produit ou une catégorie.");
  const v = { name: str(f, "name", 120) || code || "Promotion", code, note: str(f, "note", 500), kind, value: int(f, "value", "Valeur", { required: true, min: 1, max: kind === "percent" ? 100 : 1e8 })!, starts_at, ends_at, max_uses: int(f, "max_uses", "Utilisations maximales", { min: 1 }), per_customer: int(f, "per_customer", "Limite par client", { min: 1 }), min_amount: int(f, "min_amount", "Montant minimum") ?? 0, applies_to, active: bool(f, "active") };
  const pid = await sql.begin(async (tx) => {
    const pid = id ?? ((await tx`insert into promotions ${tx(v)} returning id`)[0].id as number); if (id) await tx`update promotions set ${tx(v)} where id = ${id}`;
    await tx`delete from promotion_products where promotion_id = ${pid}`; await tx`delete from promotion_categories where promotion_id = ${pid}`;
    const rows = [...(applies_to === "selection" ? include : []).map((p) => ({ promotion_id: pid, product_id: p, excluded: false })), ...exclude.map((p) => ({ promotion_id: pid, product_id: p, excluded: true }))];
    if (rows.length) await tx`insert into promotion_products ${tx(rows)}`; if (applies_to === "selection" && cats.length) await tx`insert into promotion_categories ${tx(cats.map((c) => ({ promotion_id: pid, category_id: c })))}`;
    return pid;
  });
  await logActivity(a, id ? "modification" : "création", "promotion", pid, v.name); return { ok: "Promotion enregistrée.", id: pid };
});
export const togglePromotion = async (id: number): Promise<Result> => act(async () => { const [p] = await sql`update promotions set active = not active where id = ${Number(id)} returning active`; return p?.active ? "Promotion activée." : "Promotion désactivée."; });
export const deletePromotion = async (id: number): Promise<Result> => act(async (a) => { await sql`delete from promotions where id = ${Number(id)}`; await logActivity(a, "suppression", "promotion", id); return "Promotion supprimée. Les commandes passées gardent leur remise."; });

export async function importAction(_: Result & { report?: ImportReport; preview?: boolean }, f: FormData): Promise<Result & { report?: ImportReport; preview?: boolean }> {
  let report: ImportReport | undefined; const preview = str(f, "step") === "check";
  const r = await act(async (a) => {
    const file = f.get("file"); if (!(file instanceof File) || !file.size) throw new ShopError("Choisissez un fichier CSV ou JSON."); if (file.size > 3.5e6) throw new ShopError("Fichier trop volumineux (3,5 Mo au maximum).");
    const p = parseCatalogue(await file.text(), /\.json$/i.test(file.name) ? "json" : "csv"), mode = str(f, "mode") === "update" ? "update" : "skip";
    if (preview) {
      const known = new Set((await sql`select external_id from products where external_id is not null`).map((x) => x.external_id)), dup = p.items.filter((i) => known.has(i.externalId)).length;
      report = { rows: p.rows, created: p.items.length - dup, updated: mode === "update" ? dup : 0, skipped: mode === "skip" ? dup : 0, categoriesCreated: [], issues: p.issues }; return "Vérification terminée. Rien n'a été enregistré.";
    }
    report = await importCatalogue(sql, p.items, { rows: p.rows, issues: p.issues, mode, source: file.name.slice(0, 120) }); await logActivity(a, "import", "catalogue", "", `${report.created} créés, ${report.updated} mis à jour`); return "Import terminé.";
  });
  return { ...r, report, preview };
}
/** Rapatrie les photos encore hébergées par Ecwid, par petits lots. */
export const adoptPhotos = async (): Promise<Result & { left?: number; failed?: number }> => {
  let left = 0, failed = 0;
  const r = await act(async () => {
    if (!storageReady()) throw new ShopError("Le stockage des images n'est pas configuré.");
    const rows = await sql`select id from media where storage_key is null order by random() limit 12`;
    const res = await Promise.all(rows.map((m) => adopt(m.id).then((b) => !!b, () => false))); failed = res.filter((x) => !x).length;
    left = (await sql`select count(*)::int n from media where storage_key is null`)[0].n; return left ? `${left} photographies restantes.` : "Toutes les photographies sont chez vous.";
  });
  return { ...r, left, failed };
};
export async function searchProducts(q: string, ids?: number[]): Promise<{ id: number; name: string; price: number; image_id: string | null; status: string }[]> {
  const { requireAdmin } = await import("@/lib/auth"); await requireAdmin();
  const words = fold(String(q)).split(/\s+/).filter(Boolean).slice(0, 5).map((w) => `%${w.replace(/[\\%_]/g, "\\$&")}%`), list = idList(ids);
  const r = await sql`select id, name, price, image_id, status from product_cards where ${ids ? sql`id = any(${list})` : sql`status not in ('deleted','archived') ${words.length ? sql`and search_text like all(${words})` : sql``}`} order by ${ids ? sql`array_position(${list}::bigint[], id)` : sql`featured desc, name`} limit ${ids ? 500 : 12}`;
  return r.map((x) => ({ id: x.id, name: x.name, price: x.price, image_id: x.image_id, status: x.status }));
}
/** Quantité changée depuis la liste. Un produit marqué « Épuisé » à la main le reste : seul son état le remet en vente. */
export const setStock = async (id: number, raw: string): Promise<Result> => act(async (a) => {
  const n = optInt(raw, "Quantité"); if (n !== null && n > 1e6) throw new ShopError("Quantité trop élevée.");
  const [p] = await sql`update products set stock = ${n}, updated_at = now() where id = ${Number(id)} and status <> 'deleted' and not exists (select 1 from product_variants v where v.product_id = products.id) returning name`;
  if (!p) throw new ShopError("Ce produit a des variantes : son stock se règle dans sa fiche.");
  await logActivity(a, "stock", "produit", id, `${p.name} : ${n ?? "non suivi"}`); return `${p.name} : ${n === null ? "stock non suivi" : `${n} en stock`}.`;
});
