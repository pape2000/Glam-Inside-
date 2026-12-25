import type { Sql } from "postgres";
import { CATEGORY_TREE, fold, slugify, type CatalogueItem, type RowIssue } from "./catalogue.ts";

export type ImportReport = { rows: number; created: number; updated: number; skipped: number; categoriesCreated: string[]; issues: RowIssue[] };

/** Import atomique et rejouable : l'identifiant externe évite tout doublon. */
export async function importCatalogue(sql: Sql, items: CatalogueItem[], opts: { rows: number; issues: RowIssue[]; mode: "skip" | "update"; source: string }): Promise<ImportReport> {
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(221001)`;
    const cats = new Map((await tx`select id, name from categories`).map((c) => [fold(c.name), c.id as number]));
    const catSlugs = new Set((await tx`select slug from categories`).map((c) => c.slug as string));
    const categoriesCreated: string[] = [];
    const ensure = async (name: string, parent: number | null = null, position = 100, description = "") => {
      const hit = cats.get(fold(name));
      if (hit) return hit;
      let slug = slugify(name); for (let n = 2; catSlugs.has(slug); n++) slug = `${slugify(name)}-${n}`;
      const [c] = await tx`insert into categories ${tx({ name, slug, parent_id: parent, position, description })} returning id`;
      catSlugs.add(slug); cats.set(fold(name), c.id); categoriesCreated.push(name);
      return c.id as number;
    };
    const wanted = new Set(items.flatMap((i) => i.categories.map(fold)));
    for (const [i, top] of CATEGORY_TREE.entries()) {
      if (![top.name, ...top.children].some((n) => wanted.has(fold(n)))) continue;
      const id = await ensure(top.name, null, i, top.description);
      for (const [j, child] of top.children.entries()) if (wanted.has(fold(child))) await ensure(child, id, j);
    }
    const existing = new Map((await tx`select id, external_id from products where external_id is not null`).map((p) => [p.external_id as string, p.id as number]));
    const slugs = new Set((await tx`select slug from products`).map((p) => p.slug as string));
    let created = 0, updated = 0, skipped = 0;
    const fresh: { row: CatalogueItem; slug: string }[] = [];
    for (const it of items) {
      const id = existing.get(it.externalId);
      if (id && opts.mode === "skip") { skipped++; continue; }
      if (id) {
        await tx`update products set price = ${it.price}, compare_at = ${it.compareAt}, stock = ${it.stock}, updated_at = now() where id = ${id}`;
        updated++; continue;
      }
      let slug = slugify(it.name); for (let n = 2; slugs.has(slug); n++) slug = `${slugify(it.name)}-${n}`;
      slugs.add(slug); fresh.push({ row: it, slug });
    }
    if (fresh.length) {
      const rows = await tx`insert into products ${tx(fresh.map(({ row: r, slug }) => ({
        external_id: r.externalId, slug, name: r.name, sku: r.sku, kind: r.kind, description: r.description, features: tx.json(r.features),
        price: r.price, compare_at: r.compareAt, stock: r.stock, status: "published", featured: !!r.featured, search_text: fold(`${r.name} ${r.kind} ${r.categories.join(" ")} ${r.sku ?? ""}`),
      })) as never)} returning id, external_id`;
      const ids = new Map(rows.map((r) => [r.external_id as string, r.id as number]));
      const links: { product_id: number; category_id: number }[] = [], pics: { source_url: string; alt: string; pid: number; position: number }[] = [];
      for (const { row } of fresh) {
        const pid = ids.get(row.externalId)!;
        for (const c of row.categories) links.push({ product_id: pid, category_id: await ensure(c) });
        row.images.forEach((source_url, position) => pics.push({ source_url, alt: row.name, pid, position }));
      }
      if (links.length) await tx`insert into product_categories ${tx(links)} on conflict do nothing`;
      if (pics.length) {
        const media = pics.map((p) => ({ id: crypto.randomUUID(), source_url: p.source_url, alt: p.alt }));
        await tx`insert into media ${tx(media)}`;
        await tx`insert into product_images ${tx(pics.map((p, i) => ({ product_id: p.pid, media_id: media[i].id, position: p.position })))}`;
      }
      created = fresh.length;
    }
    const report: ImportReport = { rows: opts.rows, created, updated, skipped, categoriesCreated, issues: opts.issues };
    await tx`insert into import_runs ${tx({ source: opts.source, report: tx.json(report as never) } as never)}`;
    return report;
  }) as Promise<ImportReport>;
}
