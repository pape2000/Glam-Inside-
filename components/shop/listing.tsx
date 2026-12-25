import Link from "next/link";
import { listProducts, PAGE_SIZE, type Category, type Filters } from "@/lib/shop";
import { formatPrice } from "@/lib/pricing";
import { Icon } from "@/components/ui";
import { Grid } from "./card";
import { SortSelect } from "./sort";

export type SP = Record<string, string | string[] | undefined>;
const one = (v: SP[string]) => (Array.isArray(v) ? v[0] : v) ?? "";
const num = (v: string) => { const n = Number(v); return v && Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), 1e8) : undefined; };
export const parseFilters = (sp: SP): Filters => ({ q: one(sp.q).slice(0, 80) || undefined, min: num(one(sp.min)), max: num(one(sp.max)), available: one(sp.dispo) === "1" || undefined, kind: one(sp.type).slice(0, 60) || undefined, tag: one(sp.etiquette).slice(0, 60) || undefined, sort: ["nouveautes", "prix-asc", "prix-desc", "ventes"].includes(one(sp.tri)) ? one(sp.tri) : undefined, page: Math.min(num(one(sp.page)) ?? 1, 500) });

export async function Listing({ base, path, sp, chips }: { base: Filters; path: string; sp: SP; chips?: Pick<Category, "name" | "slug">[] }) {
  const f = { ...parseFilters(sp), ...base }, r = await listProducts(f), pages = Math.max(1, Math.ceil(r.total / PAGE_SIZE)), page = f.page ?? 1;
  const cur: Record<string, string> = Object.fromEntries(Object.entries({ q: path === "/recherche" ? f.q : "", min: f.min, max: f.max, dispo: f.available ? "1" : "", type: base.kind ? "" : f.kind, etiquette: f.tag, tri: f.sort }).filter(([, v]) => v).map(([k, v]) => [k, String(v)]));
  const url = (p: Record<string, string>) => { const u = new URLSearchParams(Object.entries({ ...cur, ...p }).filter(([, v]) => v)); return `${path}${u.size ? `?${u}` : ""}`; };
  const active = [f.min && ["min", `Dès ${formatPrice(f.min)}`], f.max && ["max", `Jusqu'à ${formatPrice(f.max)}`], f.available && ["dispo", "En stock"], cur.type && ["type", cur.type], f.tag && ["etiquette", r.tags.find((t) => t.slug === f.tag)?.name ?? f.tag]].filter(Boolean) as [string, string][];
  return (
    <div className="wrap pb-28">
      {!!chips?.length && <nav aria-label="Sous-catégories" className="mb-8 flex flex-wrap gap-2.5">{chips.map((c) => <Link key={c.slug} href={`/collections/${c.slug}`} className="btn btn-trait !min-h-11 !px-5 !py-2">{c.name}</Link>)}</nav>}
      <div className="mb-10 flex flex-wrap items-start justify-between gap-4 border-y border-trait py-3">
        <details className="group w-full sm:w-auto sm:flex-1">
          <summary className="flex min-h-11 w-fit list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden">Filtrer <Icon name="down" className="size-4 transition-transform group-open:rotate-180" /></summary>
          <form action={path} className="grid gap-6 pb-5 pt-5 sm:grid-cols-2 lg:grid-cols-4">
            {cur.q && <input type="hidden" name="q" value={cur.q} />}{f.sort && <input type="hidden" name="tri" value={f.sort} />}
            <fieldset><legend className="etiq">Prix en FCFA</legend><div className="flex items-center gap-2"><input name="min" inputMode="numeric" pattern="[0-9]*" defaultValue={f.min} placeholder="Min" aria-label="Prix minimum" className="champ" /><span aria-hidden="true">à</span><input name="max" inputMode="numeric" pattern="[0-9]*" defaultValue={f.max} placeholder={String(r.maxPrice || "Max")} aria-label="Prix maximum" className="champ" /></div></fieldset>
            {r.kinds.length > 1 && <label><span className="etiq">Type de produit</span><select name="type" defaultValue={cur.type ?? ""} className="champ"><option value="">Tous</option>{r.kinds.map((k) => <option key={k}>{k}</option>)}</select></label>}
            {r.tags.length > 0 && <label><span className="etiq">Étiquette</span><select name="etiquette" defaultValue={f.tag ?? ""} className="champ"><option value="">Toutes</option>{r.tags.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</select></label>}
            <div className="flex flex-col justify-end gap-3"><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="dispo" value="1" defaultChecked={!!f.available} className="size-5 accent-noir" />En stock seulement</label><button className="btn btn-noir">Afficher les produits</button></div>
          </form>
        </details>
        <div className="flex items-center gap-6"><p className="text-sm text-pierre" role="status">{r.total} produit{r.total > 1 ? "s" : ""}</p><SortSelect value={f.sort ?? ""} base={url({ tri: "" })} /></div>
      </div>
      {active.length > 0 && <ul className="-mt-4 mb-8 flex flex-wrap gap-2.5">{active.map(([k, label]) => <li key={k}><Link href={url({ [k]: "" })} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-champagne px-3.5 text-sm">{label}<Icon name="close" className="size-3.5" /><span className="sr-only">, retirer ce filtre</span></Link></li>)}<li><Link href={cur.q ? `${path}?q=${encodeURIComponent(cur.q)}` : path} className="inline-flex min-h-10 items-center text-sm underline underline-offset-4">Tout effacer</Link></li></ul>}
      {r.items.length ? <Grid items={r.items} eager={4} /> : <div className="py-20 text-center"><p className="t3">Aucun produit ne correspond</p><p className="mt-3 text-pierre">Essayez un autre mot ou retirez un filtre.</p></div>}
      {pages > 1 && <nav aria-label="Pages" className="mt-20 flex items-center justify-center gap-6">{page > 1 ? <Link rel="prev" className="btn btn-trait !px-5" href={url({ page: page > 2 ? String(page - 1) : "" })}><Icon name="left" className="size-4" />Précédent</Link> : null}<span className="tabular-nums">{page} / {pages}</span>{page < pages ? <Link rel="next" className="btn btn-trait !px-5" href={url({ page: String(page + 1) })}>Suivant<Icon name="chevron" className="size-4" /></Link> : null}</nav>}
    </div>
  );
}
