import type { Metadata } from "next";
import Link from "next/link";
import { Img } from "@/components/ui";
import { getCategories } from "@/lib/shop";
export const revalidate = 300;
export const metadata: Metadata = { title: "Collections", description: "Tous les univers de la boutique : parfums, lunettes, bracelets, montres, sacs et bijoux.", alternates: { canonical: "/collections" } };
export default async function Page() {
  const cats = await getCategories();
  return (
    <div className="wrap py-14 md:py-20"><h1 className="t1">Collections</h1>
      <ul className="mt-12 divide-y divide-trait border-y border-trait md:mt-20">
        {cats.map((c, i) => (
          <li key={c.id} className="grid items-center gap-6 py-8 grid-cols-[7.5rem_1fr] sm:grid-cols-[13rem_1fr] md:grid-cols-[17rem_1fr] md:gap-14">
            <Link href={`/collections/${c.slug}`} className="carte photo cadre-s block aspect-square" tabIndex={-1} aria-hidden="true"><Img framed id={c.image_id} alt="" sizes="(min-width:768px) 17rem, 13rem" className="zoom" priority={i < 2} /></Link>
            <div><h2 className="t2"><Link href={`/collections/${c.slug}`} className="hover:text-or-fonce">{c.name}</Link></h2>{c.description && <p className="mt-2 max-w-lg text-pierre">{c.description}</p>}
              {c.children.length > 0 && <ul className="mt-5 flex flex-wrap gap-x-7 gap-y-1">{c.children.map((s) => <li key={s.id}><Link href={`/collections/${s.slug}`} className="inline-block py-2"><span className="lien">{s.name}</span></Link></li>)}</ul>}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
