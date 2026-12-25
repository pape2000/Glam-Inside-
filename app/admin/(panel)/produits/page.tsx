import type { Metadata } from "next";
import Link from "next/link";
import { AutoFilter } from "@/components/admin/client";
import { Empty, Head, Pager, Panel } from "@/components/admin/ui";
import { ProductTable } from "@/components/admin/product-table";
import { Icon } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { fold } from "@/lib/catalogue";
import { sql } from "@/lib/db";
export const metadata: Metadata = { title: "Produits" };
const N = 30;
const VIEWS: [string, string][] = [["", "Catalogue"], ["published", "En vente"], ["epuise", "Épuisés"], ["draft", "Brouillons"], ["disabled", "Désactivés"], ["archived", "Archivés"], ["deleted", "Corbeille"]];
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin(); const sp = await searchParams, page = Math.max(1, Number(sp.page) || 1), view = VIEWS.some(([v]) => v === sp.etat) ? sp.etat : "", q = (sp.q ?? "").slice(0, 80), cat = Number(sp.categorie) || null, words = fold(q).split(/\s+/).filter(Boolean).map((w) => `%${w.replace(/[\\%_]/g, "\\$&")}%`);
  const state = (v: string) => v === "" ? sql`status not in ('archived','deleted')` : v === "epuise" ? sql`(status = 'sold_out' or (status = 'published' and not available))` : v === "published" ? sql`status = 'published' and available` : sql`status = ${v}`;
  const w = sql`${state(view)} ${words.length ? sql`and search_text like all(${words})` : sql``} ${cat ? sql`and ${cat} = any(category_ids)` : sql``} ${sp.vedette ? sql`and featured` : sql``}`;
  const [rows, [{ n }], cats, counts] = await Promise.all([
    sql`select id, name, slug, kind, price, compare_at, stock, status, available, featured, image_id, variant_count from product_cards where ${w} order by updated_at desc, id desc limit ${N} offset ${(page - 1) * N}`, sql`select count(*)::int n from product_cards where ${w}`, sql`select c.id, c.name, p.name parent from categories c left join categories p on p.id = c.parent_id order by coalesce(p.position, c.position), c.parent_id nulls first, c.position`, Promise.all(VIEWS.map(([v]) => sql`select count(*)::int n from product_cards where ${state(v)}`.then((r) => r[0].n as number)))]);
  const url = (p: Record<string, string>) => { const u = new URLSearchParams(Object.entries({ ...sp, page: "", ...p }).filter(([, v]) => v)); return `/admin/produits${u.size ? `?${u}` : ""}`; };
  return (
    <><Head title="Produits" text="Rien ne se perd : un produit archivé ou épuisé se réactive en un clic."><Link href="/admin/produits/import" className="abtn">Importer</Link><Link href="/admin/produits/nouveau" className="abtn abtn-p"><Icon name="plus" className="size-4" />Ajouter un produit</Link></Head>
      <nav aria-label="État" className="rail mb-5 !gap-1 border-b border-trait">{VIEWS.map(([v, l], i) => <Link key={v} href={url({ etat: v })} aria-current={v === view ? "page" : undefined} className="-mb-px flex min-h-12 items-center border-b-2 border-transparent px-3.5 text-pierre hover:text-noir aria-[current=page]:border-or aria-[current=page]:font-medium aria-[current=page]:text-noir">{l}<span className="ml-2 text-sm tabular-nums opacity-70">{counts[i]}</span></Link>)}</nav>
      <AutoFilter key={view} className="mb-5 grid gap-3 sm:grid-cols-[1.6fr_1fr_auto]"><input type="hidden" name="etat" value={view} /><input type="search" name="q" defaultValue={q} placeholder="Nom, type, référence" aria-label="Rechercher un produit" className="champ" /><select name="categorie" defaultValue={cat ?? ""} aria-label="Catégorie" className="champ"><option value="">Toutes les catégories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.parent ? `${c.parent} › ` : ""}{c.name}</option>)}</select><label className="flex items-center gap-2.5 px-2"><input type="checkbox" name="vedette" value="1" defaultChecked={!!sp.vedette} className="size-5 accent-noir" />Vedettes</label></AutoFilter>
      <Panel>{rows.length ? <><ProductTable key={rows.map((r) => r.id).join()} rows={rows.map((r) => ({ ...r })) as never} view={view} /><Pager page={page} pages={Math.ceil(n / N)} total={n} noun="produit" href={(p) => url({ page: String(p) })} /></> : <Empty title={q || cat ? "Aucun produit ne correspond" : view === "deleted" ? "La corbeille est vide" : view === "archived" ? "Aucun produit archivé" : "Rien ici pour l'instant"} text={view === "archived" ? "Archivez un produit pour le retirer de la boutique sans perdre sa fiche." : "Changez de vue ou de recherche."} />}</Panel></>
  );
}
