import Link from "next/link";
import { listProducts, PAGE_SIZE, type Category, type Filters } from "@/lib/shop";
import { formatPrice } from "@/lib/pricing";
import { Icon, Img } from "@/components/ui";
import { Grid } from "./card";
import { FilterDrawer } from "./filter-drawer";
import { SortSelect } from "./sort";

export type SP = Record<string, string | string[] | undefined>;
const one = (v: SP[string]) => (Array.isArray(v) ? v[0] : v) ?? "";
const num = (v: string) => { const n = Number(v); return v && Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), 1e8) : undefined; };
export const parseFilters = (sp: SP): Filters => ({ q: one(sp.q).slice(0, 80) || undefined, min: num(one(sp.min)), max: num(one(sp.max)), available: one(sp.dispo) === "1" || undefined, kind: one(sp.type).slice(0, 60) || undefined, tag: one(sp.etiquette).slice(0, 60) || undefined, sort: ["nouveautes", "prix-asc", "prix-desc", "ventes"].includes(one(sp.tri)) ? one(sp.tri) : undefined, page: Math.min(num(one(sp.page)) ?? 1, 500) });

export async function Listing({ base, path, sp, chips }: { base: Filters; path: string; sp: SP; chips?: (Pick<Category, "name" | "slug" | "image_id"> & { on?: boolean })[] }) {
  const f = { ...parseFilters(sp), ...base }, r = await listProducts(f), pages = Math.max(1, Math.ceil(r.total / PAGE_SIZE)), page = f.page ?? 1;
  const cur: Record<string, string> = Object.fromEntries(Object.entries({ q: path === "/recherche" ? f.q : "", min: f.min, max: f.max, dispo: f.available ? "1" : "", type: base.kind ? "" : f.kind, etiquette: f.tag, tri: f.sort }).filter(([, v]) => v).map(([k, v]) => [k, String(v)]));
  const url = (p: Record<string, string>) => { const u = new URLSearchParams(Object.entries({ ...cur, ...p }).filter(([, v]) => v)); return `${path}${u.size ? `?${u}` : ""}`; };
  const active = [f.min && ["min", `Dès ${formatPrice(f.min)}`], f.max && ["max", `Jusqu'à ${formatPrice(f.max)}`], f.available && ["dispo", "En stock"], cur.type && ["type", cur.type], f.tag && ["etiquette", r.tags.find((t) => t.slug === f.tag)?.name ?? f.tag]].filter(Boolean) as [string, string][];
  const clear = cur.q ? `${path}?q=${encodeURIComponent(cur.q)}` : path, near = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return (
    <div className="wrap pb-28">
      {!!chips?.length && <nav aria-label="Rayons" className="mb-6 mt-8 md:mt-10"><ul className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:gap-3">{chips.map((c) => <li key={c.slug}><Link href={`/collections/${c.slug}`} aria-current={c.on ? "page" : undefined} className="flex h-full min-h-15 items-center gap-3 rounded-md rounded-tl-2xl rounded-br-2xl border border-trait py-1.5 pl-1.5 pr-4 text-[.9375rem] leading-tight transition-colors hover:border-noir aria-[current=page]:border-noir aria-[current=page]:font-medium"><span className="photo size-12 flex-none rounded rounded-tl-xl rounded-br-xl"><Img framed id={c.image_id} alt="" sizes="48px" /></span>{c.name}</Link></li>)}</ul></nav>}
      <div data-barre="haut" className="sticky top-[4.75rem] z-20 -mx-2 mb-9 bg-blanc px-2"><div className="flex items-center justify-between gap-4 border-b border-trait py-2.5">
        <FilterDrawer count={active.length}>
          <form action={path} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-9 overflow-y-auto px-6 py-7">
              {cur.q && <input type="hidden" name="q" value={cur.q} />}{f.sort && <input type="hidden" name="tri" value={f.sort} />}
              <label className="flex items-center justify-between gap-4"><span className="font-medium">En stock seulement</span><input type="checkbox" role="switch" name="dispo" value="1" defaultChecked={!!f.available} className="inter" /></label>
              {r.kinds.length > 1 && <Pills name="type" legend="Type de produit" all="Tous" value={cur.type ?? ""} options={r.kinds.map((k) => [k, k])} />}
              <fieldset><legend className="etiq">Prix en FCFA</legend><div className="flex items-center gap-3"><input name="min" inputMode="numeric" pattern="[0-9]*" defaultValue={f.min} placeholder="Min" aria-label="Prix minimum" className="champ" /><span aria-hidden="true">à</span><input name="max" inputMode="numeric" pattern="[0-9]*" defaultValue={f.max} placeholder={String(r.maxPrice || "Max")} aria-label="Prix maximum" className="champ" /></div></fieldset>
              {r.tags.length > 0 && <Pills name="etiquette" legend="Étiquette" all="Toutes" value={f.tag ?? ""} options={r.tags.map((t) => [t.slug, t.name])} />}
            </div>
            <div className="flex items-center gap-5 border-t border-trait px-6 py-5"><button className="btn btn-noir flex-1">Afficher les produits</button>{active.length > 0 && <Link href={clear} className="text-sm underline underline-offset-4">Tout effacer</Link>}</div>
          </form>
        </FilterDrawer>
        <div className="flex items-center gap-5"><p className="whitespace-nowrap text-sm text-pierre" role="status">{r.total} produit{r.total > 1 ? "s" : ""}</p><SortSelect value={f.sort ?? ""} base={url({ tri: "" })} /></div></div>
      </div>
      {active.length > 0 && <ul className="-mt-3 mb-8 flex flex-wrap gap-2.5">{active.map(([k, label]) => <li key={k}><Link href={url({ [k]: "" })} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-champagne px-3.5 text-sm">{label}<Icon name="close" className="size-3.5" /><span className="sr-only">, retirer ce filtre</span></Link></li>)}<li><Link href={clear} className="inline-flex min-h-10 items-center text-sm underline underline-offset-4">Tout effacer</Link></li></ul>}
      {r.items.length ? <Grid items={r.items} eager={4} /> : <div className="py-20 text-center"><p className="t3">Aucun produit ne correspond</p><p className="mt-3 text-pierre">Essayez un autre mot ou retirez un filtre.</p></div>}
      {pages > 1 && <nav aria-label="Pages" className="mt-20 flex items-center justify-center gap-1.5">
        {page > 1 && <Link rel="prev" className="rond mr-2" aria-label="Page précédente" href={url({ page: page > 2 ? String(page - 1) : "" })}><Icon name="left" className="size-4" /></Link>}
        {near.map((n, i) => <span key={n} className="flex items-center gap-1.5">{i > 0 && n - near[i - 1] > 1 && <span aria-hidden="true" className="px-1 text-pierre">…</span>}<Link href={url({ page: n > 1 ? String(n) : "" })} aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined} className="grid size-11 place-items-center rounded-full tabular-nums hover:bg-ivoire aria-[current=page]:bg-noir aria-[current=page]:text-white">{n}</Link></span>)}
        {page < pages && <Link rel="next" className="rond ml-2" aria-label="Page suivante" href={url({ page: String(page + 1) })}><Icon name="chevron" className="size-4" /></Link>}</nav>}
    </div>
  );
}

const Pills = ({ name, legend, all, value, options }: { name: string; legend: string; all: string; value: string; options: [string, string][] }) => <fieldset><legend className="etiq">{legend}</legend><div className="flex flex-wrap gap-2">{([["", all], ...options] as [string, string][]).map(([v, l]) => <label key={v} className="relative inline-flex min-h-11 items-center rounded-full border border-[#c8c3b9] px-4 text-[.9375rem] transition-colors hover:border-noir has-checked:border-noir has-checked:bg-noir has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-or"><input type="radio" name={name} value={v} defaultChecked={v === value} className="absolute opacity-0" />{l}</label>)}</div></fieldset>;
