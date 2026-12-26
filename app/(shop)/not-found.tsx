import Link from "next/link";
import { Icon, Img } from "@/components/ui";
import { getCategories } from "@/lib/shop";
export default async function NotFound() {
  const cats = await getCategories();
  return (
    <section className="sombre bg-noir text-ivoire"><div className="wrap py-20 md:py-28">
      <h1 className="t1 max-w-3xl">Cette page n&apos;existe pas</h1><p className="mt-6 max-w-md text-lg text-ivoire/80">L&apos;article a peut-être quitté la boutique. Cherchez-le par son nom, ou reprenez par une collection.</p>
      <form action="/recherche" role="search" className="mt-9 flex max-w-lg gap-3"><input type="search" name="q" required aria-label="Rechercher dans la boutique" placeholder="Un parfum, une montre" className="champ" /><button className="btn btn-noir flex-none"><Icon name="search" className="size-4.5" /><span className="max-sm:sr-only">Rechercher</span></button></form>
      <ul className="mt-16 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:gap-x-6 lg:grid-cols-5">{cats.slice(0, 5).map((c) => <li key={c.id}><Link href={`/collections/${c.slug}`} className="carte group block"><span className="photo cadre-s block aspect-square"><Img framed id={c.image_id} alt="" sizes="(min-width:1024px) 18vw, 46vw" className="zoom" /></span><span className="t3 mt-4 block group-hover:text-or-clair">{c.name}</span></Link></li>)}</ul>
    </div></section>
  );
}
