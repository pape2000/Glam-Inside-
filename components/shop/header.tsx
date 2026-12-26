"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon, Img, src } from "@/components/ui";
import { formatPrice } from "@/lib/pricing";
import { openCart, refreshCart, useCart } from "./store";

type Leaf = { name: string; slug: string; count: number; image: string | null; about: string };
export type NavItem = Leaf & { children: Leaf[] };
type Props = { nav: NavItem[]; brand: { name: string; logo: string | null; announcement: string }; hasPromo: boolean };

export function Header({ nav, brand, hasPromo }: Props) {
  const path = usePathname(), router = useRouter(), { cart } = useCart();
  const menu = useRef<HTMLDialogElement>(null), search = useRef<HTMLDialogElement>(null), [q, setQ] = useState(""), [warm, setWarm] = useState(false);
  useEffect(() => { refreshCart(); }, []);
  useEffect(() => { menu.current?.close(); search.current?.close(); openCart(false); }, [path]);
  const go = (e: React.FormEvent) => { e.preventDefault(); if (q.trim()) { search.current?.close(); router.push(`/recherche?q=${encodeURIComponent(q.trim())}`); } };
  const extra = [{ name: "Collections", href: "/collections" }, ...(hasPromo ? [{ name: "Sélection précieuse", href: "/promotions" }] : [])];
  const on = (h: string) => path === h;
  const link = "relative py-6 text-[.9375rem] after:absolute after:inset-x-0 after:bottom-4 after:h-px after:origin-left after:scale-x-0 after:bg-or after:transition-transform after:duration-300 hover:after:scale-x-100 aria-[current=page]:after:scale-x-100";
  return (
    <>
      {brand.announcement && <p className="no-print bg-noir px-4 py-2.5 text-balance text-center text-[.8125rem] text-champagne">{brand.announcement}</p>}
      <header onPointerEnter={() => setWarm(true)} onFocus={() => setWarm(true)} className="no-print sticky top-0 z-30 border-b border-trait bg-blanc">
        <div className="wrap grid h-[4.75rem] grid-cols-[1fr_auto_1fr] items-center gap-4">
          <div className="flex items-center">
            <button className="-ml-3 grid size-12 place-items-center xl:hidden" onClick={() => { setWarm(true); menu.current?.showModal(); }} aria-label="Ouvrir le menu"><Icon name="menu" className="size-6" /></button>
            <nav aria-label="Navigation principale" className="hidden xl:block"><ul className="flex items-center gap-7">
              {nav.map((c) => (
                <li key={c.slug} className="group">
                  <Link href={`/collections/${c.slug}`} aria-current={on(`/collections/${c.slug}`) ? "page" : undefined} className={link}>{c.name}</Link>
                  {c.children.length > 0 && (
                    <div className="invisible absolute left-0 right-0 top-full border-b border-trait bg-blanc opacity-0 transition-[opacity,visibility] duration-(--m-cat) group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                      <div className="wrap grid grid-cols-[minmax(0,17rem)_1fr] gap-16 py-10">
                        <div className="flex flex-col items-start"><p className="t2">{c.name}</p>{c.about && <p className="mt-3 text-pierre">{c.about}</p>}<Link href={`/collections/${c.slug}`} className="lien mt-auto">Voir les {c.count} pièces</Link></div>
                        <ul className="flex justify-end gap-6">{c.children.map((s) => <li key={s.slug} className="w-52"><Link href={`/collections/${s.slug}`} className="carte group/t block"><span className="photo cadre-s block aspect-square">{warm && <Img framed id={s.image} alt="" sizes="13rem" className="zoom" />}</span><span className="mt-3.5 block font-medium leading-tight group-hover/t:text-or-fonce">{s.name}</span><span className="text-sm text-pierre">{s.count} pièce{s.count > 1 ? "s" : ""}</span></Link></li>)}</ul>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul></nav>
          </div>
          <Link href="/" aria-label={`${brand.name}, accueil`} className="block"><img src={brand.logo ? `/media/${brand.logo}/320` : "/brand/mark.png"} alt={brand.name} width={259} height={182} className="h-12 w-auto object-contain" /></Link>
          <div className="flex items-center justify-end gap-1">
            <nav aria-label="Sélections" className="mr-5 hidden xl:block"><ul className="flex gap-7">{extra.map((e) => <li key={e.href}><Link href={e.href} aria-current={on(e.href) ? "page" : undefined} className={link}>{e.name}</Link></li>)}</ul></nav>
            <button className="grid size-12 place-items-center" onClick={() => search.current?.showModal()} aria-label="Rechercher"><Icon name="search" className="size-6" /></button>
            <button className="relative -mr-3 grid size-12 place-items-center" onClick={() => openCart(true)} aria-label={`Ouvrir le panier, ${cart?.count ?? 0} article${(cart?.count ?? 0) > 1 ? "s" : ""}`}>
              <Icon name="bag" className="size-6" />{!!cart?.count && <span className="absolute right-1 top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-or-fonce px-1 text-xs font-medium text-white">{cart.count}</span>}
            </button>
          </div>
        </div>
      </header>
      <dialog ref={menu} aria-label="Menu" className="menu fixed inset-y-0 left-0 h-dvh w-[min(26rem,90vw)] overflow-y-auto bg-ivoire p-7" onClick={(e) => e.target === menu.current && menu.current.close()}>
        <div className="flex items-center justify-between"><img src="/brand/mark.png" alt="" width={259} height={182} className="h-11 w-auto" /><button onClick={() => menu.current?.close()} aria-label="Fermer le menu" className="-mr-3 grid size-12 place-items-center"><Icon name="close" className="size-6" /></button></div>
        <nav aria-label="Menu mobile" className="mt-8"><ul>
          {nav.map((c) => (
            <li key={c.slug} className="border-b border-noir/12 py-4">
              <Link href={`/collections/${c.slug}`} className="grid grid-cols-[3.75rem_1fr_auto] items-center gap-4"><span className="photo cadre-s block size-15">{warm && <Img framed id={c.image} alt="" sizes="60px" />}</span><span className="t3">{c.name}</span><span className="text-sm tabular-nums text-pierre">{c.count}</span></Link>
              {c.children.length > 0 && <ul className="mt-1.5 pl-19">{c.children.map((s) => <li key={s.slug}><Link href={`/collections/${s.slug}`} className="block py-2 text-pierre">{s.name}</Link></li>)}</ul>}
            </li>
          ))}
          {[{ name: "Accueil", href: "/" }, ...extra].map((e) => <li key={e.href} className="border-b border-noir/12"><Link href={e.href} className="t3 block py-4">{e.name}</Link></li>)}
        </ul></nav>
      </dialog>
      <dialog ref={search} aria-label="Recherche" className="recherche fixed inset-x-0 top-0 max-h-dvh w-full overflow-y-auto bg-ivoire" onClick={(e) => e.target === search.current && search.current.close()}>
        <form onSubmit={go} role="search" className="wrap flex items-center gap-3 pt-7 sm:pt-11">
          <Icon name="search" className="size-7 flex-none text-or-fonce max-sm:hidden" />
          <input autoFocus type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" aria-label="Rechercher un parfum, une montre, une marque" placeholder="Un parfum, une montre, une marque" className="t3 min-w-0 flex-1 border-b border-noir/30 bg-transparent py-2 outline-none placeholder:text-pierre/80 focus:border-noir" />
          <button className="btn btn-noir hidden sm:inline-flex">Rechercher</button>
          <button type="button" onClick={() => search.current?.close()} aria-label="Fermer la recherche" className="grid size-12 flex-none place-items-center"><Icon name="close" className="size-6" /></button>
        </form>
        <Suggestions q={q} nav={nav} close={() => search.current?.close()} />
      </dialog>
    </>
  );
}

type Hit = { name: string; slug: string; kind: string; price: number; compareAt: number | null; image: string | null; available: boolean };
type Found = { q: string; total: number; items: Hit[]; cats: { name: string; slug: string; count: number }[] };
/** Résultats pendant la frappe. Une réponse arrivée trop tard est ignorée. */
function Suggestions({ q, nav, close }: { q: string; nav: NavItem[]; close: () => void }) {
  const [r, set] = useState<Found | null>(null), w = q.trim(), live = w.length >= 2;
  useEffect(() => {
    if (!live) return; const c = new AbortController();
    const t = setTimeout(() => fetch(`/api/recherche?q=${encodeURIComponent(w.toLowerCase())}`, { signal: c.signal }).then((x) => x.json()).then((d) => set({ q: w, ...d })).catch(() => {}), 180);
    return () => { clearTimeout(t); c.abort(); };
  }, [w, live]);
  if (!live || !r) return <div className="wrap py-9 sm:pb-12"><ul className="flex flex-wrap gap-x-8 gap-y-1">{nav.flatMap((c) => (c.children.length ? c.children : [c])).map((c) => <li key={c.slug}><Link href={`/collections/${c.slug}`} onClick={close} className="inline-block py-2"><span className="lien">{c.name}</span></Link></li>)}</ul></div>;
  return (
    <div className="wrap py-9 sm:pb-12" aria-live="polite">
      {r.cats.length > 0 && <ul className="mb-7 flex flex-wrap gap-x-8 gap-y-1">{r.cats.map((c) => <li key={c.slug}><Link href={`/collections/${c.slug}`} onClick={close} className="inline-block py-2"><span className="lien">{c.name}</span> <span className="text-sm text-pierre">{c.count}</span></Link></li>)}</ul>}
      {r.items.length ? <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-6 lg:gap-y-6">{r.items.map((p) => <li key={p.slug}><Link href={`/produit/${p.slug}`} onClick={close} className="group grid grid-cols-[4.5rem_1fr] items-center gap-4 lg:block"><span className="photo cadre-s block aspect-square [--photo:#fff]">{p.image && <img src={src(p.image, 320, true)} alt="" width={320} height={320} className={p.available ? "" : "opacity-50"} />}</span><span className="block lg:mt-3"><span className="nom line-clamp-2 underline-offset-4 group-hover:underline">{p.name}</span><span className="text-sm tabular-nums text-pierre">{p.available ? formatPrice(p.price) : "Épuisé"}</span></span></Link></li>)}</ul> : <p className="t3">Aucun produit pour « {r.q} »</p>}
      {r.total > r.items.length && <Link href={`/recherche?q=${encodeURIComponent(r.q)}`} onClick={close} className="btn btn-trait mt-8">Voir les {r.total} résultats</Link>}
    </div>
  );
}
