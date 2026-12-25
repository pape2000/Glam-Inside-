"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import { openCart, refreshCart, useCart } from "./store";

export type NavItem = { name: string; slug: string; children: { name: string; slug: string }[] };
type Props = { nav: NavItem[]; brand: { name: string; logo: string | null; announcement: string }; hasPromo: boolean };

export function Header({ nav, brand, hasPromo }: Props) {
  const path = usePathname(), router = useRouter(), { cart } = useCart();
  const menu = useRef<HTMLDialogElement>(null), search = useRef<HTMLDialogElement>(null), [q, setQ] = useState("");
  useEffect(() => { refreshCart(); }, []);
  useEffect(() => { menu.current?.close(); search.current?.close(); openCart(false); }, [path]);
  const go = (e: React.FormEvent) => { e.preventDefault(); if (q.trim()) { search.current?.close(); router.push(`/recherche?q=${encodeURIComponent(q.trim())}`); } };
  const extra = [{ name: "Collections", href: "/collections" }, ...(hasPromo ? [{ name: "Sélection précieuse", href: "/promotions" }] : [])];
  const on = (h: string) => path === h;
  const link = "relative py-6 text-[.9375rem] after:absolute after:inset-x-0 after:bottom-4 after:h-px after:origin-left after:scale-x-0 after:bg-or after:transition-transform after:duration-300 hover:after:scale-x-100 aria-[current=page]:after:scale-x-100";
  return (
    <>
      {brand.announcement && <p className="no-print bg-noir px-4 py-2.5 text-center text-[.8125rem] text-champagne">{brand.announcement}</p>}
      <header className="no-print sticky top-0 z-30 border-b border-trait bg-blanc">
        <div className="wrap grid h-[4.75rem] grid-cols-[1fr_auto_1fr] items-center gap-4">
          <div className="flex items-center">
            <button className="-ml-3 grid size-12 place-items-center xl:hidden" onClick={() => menu.current?.showModal()} aria-label="Ouvrir le menu"><Icon name="menu" className="size-6" /></button>
            <nav aria-label="Navigation principale" className="hidden xl:block"><ul className="flex items-center gap-7">
              {nav.map((c) => (
                <li key={c.slug} className="group">
                  <Link href={`/collections/${c.slug}`} aria-current={on(`/collections/${c.slug}`) ? "page" : undefined} className={link}>{c.name}</Link>
                  {c.children.length > 0 && (
                    <div className="invisible absolute left-0 right-0 top-full border-b border-trait bg-blanc opacity-0 transition-[opacity,visibility] duration-300 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                      <ul className="wrap flex flex-wrap items-baseline gap-x-14 gap-y-3 py-10">
                        {c.children.map((s) => <li key={s.slug}><Link href={`/collections/${s.slug}`} className="t3 hover:text-or-fonce">{s.name}</Link></li>)}
                      </ul>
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
          <li className="border-b border-trait"><Link href="/" className="t3 block py-4">Accueil</Link></li>
          {nav.map((c) => (
            <li key={c.slug} className="border-b border-trait py-4">
              <Link href={`/collections/${c.slug}`} className="t3 block">{c.name}</Link>
              {c.children.length > 0 && <ul className="mt-2">{c.children.map((s) => <li key={s.slug}><Link href={`/collections/${s.slug}`} className="block py-2 text-pierre">{s.name}</Link></li>)}</ul>}
            </li>
          ))}
          {extra.map((e) => <li key={e.href} className="border-b border-trait"><Link href={e.href} className="t3 block py-4">{e.name}</Link></li>)}
        </ul></nav>
      </dialog>
      <dialog ref={search} aria-label="Recherche" className="fixed inset-x-0 top-0 w-full bg-ivoire" onClick={(e) => e.target === search.current && search.current.close()}>
        <form onSubmit={go} role="search" className="wrap flex items-center gap-3 py-8 sm:py-12">
          <Icon name="search" className="size-7 flex-none text-or-fonce" />
          <input autoFocus type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un parfum, une montre, une marque" placeholder="Un parfum, une montre, une marque" className="t3 min-w-0 flex-1 border-b border-noir/30 bg-transparent py-2 outline-none placeholder:text-pierre/80 focus:border-noir" />
          <button className="btn btn-noir hidden sm:inline-flex">Rechercher</button>
          <button type="button" onClick={() => search.current?.close()} aria-label="Fermer la recherche" className="grid size-12 flex-none place-items-center"><Icon name="close" className="size-6" /></button>
        </form>
      </dialog>
    </>
  );
}
