import type { Metadata } from "next";
import Link from "next/link";
import { Icon, Img, Price } from "@/components/ui";
import { getCategories, pickProducts } from "@/lib/shop";
export const revalidate = 300;
export const metadata: Metadata = { title: "Collections", description: "Tous les univers de la boutique : parfums, lunettes, bracelets, montres, sacs et bijoux.", alternates: { canonical: "/collections" } };
const SKIN = ["bg-blanc", "bg-ivoire", "sombre bg-noir text-ivoire"], n = (v: number) => `${v} pièce${v > 1 ? "s" : ""}`;
/** Une collection par chapitre : sa photographie d'un côté, ses rayons ou ses pièces de l'autre, en alternance. */
export default async function Page() {
  const cats = await getCategories(), pieces = await Promise.all(cats.map((c) => (c.children.length ? [] : pickProducts({ category: c.id, limit: 3, onlyAvailable: true, exclude: [] }))));
  return (
    <>
      <header className="wrap grid items-end gap-x-16 gap-y-8 pb-12 pt-14 md:pb-16 md:pt-20 lg:grid-cols-[auto_minmax(0,1fr)]"><h1 className="t1">Collections</h1>
        <nav aria-label="Aller à une collection" className="lg:pb-3 lg:text-right"><ul className="flex flex-wrap gap-x-7 gap-y-1 lg:justify-end">{cats.map((c) => <li key={c.id}><a href={`#${c.slug}`} className="inline-block py-2"><span className="lien">{c.name}</span></a></li>)}</ul></nav></header>
      {cats.map((c, i) => { const dark = i % 3 === 2, line = dark ? "border-ivoire/20" : "border-noir/15"; return (
        <section key={c.id} id={c.slug} aria-labelledby={`t-${c.slug}`} className={`scroll-mt-[4.75rem] py-14 md:py-24 ${i ? SKIN[i % 3] : "border-t border-trait bg-blanc"}`}>
          <div className={`wrap grid items-center gap-10 lg:gap-20 ${i % 2 ? "lg:grid-cols-[1fr_1.12fr]" : "lg:grid-cols-[1.12fr_1fr]"}`}>
            <Link href={`/collections/${c.slug}`} tabIndex={-1} aria-hidden="true" className={`carte photo cadre block aspect-square max-sm:aspect-[5/4] ${i % 2 ? "lg:order-2" : ""}`}><Img framed id={c.image_id} alt="" sizes="(min-width:1024px) 50vw, 100vw" priority={i === 0} className="zoom" /></Link>
            <div>
              <h2 id={`t-${c.slug}`} className="t1"><Link href={`/collections/${c.slug}`} className={dark ? "hover:text-or-clair" : "hover:text-or-fonce"}>{c.name}</Link></h2>
              {c.description && <p className="mt-5 max-w-md text-lg opacity-80">{c.description}</p>}
              {c.children.length > 0 ? <ul className={`mt-9 border-t ${line}`}>{c.children.map((s) => (
                <li key={s.id} className={`border-b ${line}`}><Link href={`/collections/${s.slug}`} className="group grid grid-cols-[4rem_1fr_auto] items-center gap-5 py-3.5 sm:grid-cols-[5rem_1fr_auto]"><span className="photo cadre-s block aspect-square"><Img framed id={s.image_id} alt="" sizes="80px" /></span><span><span className="t3 block transition-transform duration-500 ease-luxe group-hover:translate-x-2">{s.name}</span><span className="text-sm opacity-70">{n(s.count)}</span></span><Icon name="chevron" className="size-5 opacity-50 transition-opacity group-hover:opacity-100" /></Link></li>))}</ul>
                : pieces[i].length > 0 && <ul className="mt-9 grid grid-cols-3 gap-3 sm:gap-5">{pieces[i].map((p) => <li key={p.id}><Link href={`/produit/${p.slug}`} className="carte group block"><span className="photo cadre-s block aspect-square"><Img framed id={p.image_id} alt="" sizes="(min-width:1024px) 14vw, 30vw" className="zoom" /></span><span className="nom mt-3 line-clamp-2 underline-offset-4 group-hover:underline">{p.name}</span><Price price={p.price} className="mt-1 text-sm" /></Link></li>)}</ul>}
              <Link href={`/collections/${c.slug}`} className="btn btn-trait mt-9">Voir {c.count > 1 ? `les ${n(c.count)}` : "la pièce"}</Link>
            </div>
          </div>
        </section>); })}
    </>
  );
}
