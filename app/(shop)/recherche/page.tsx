import type { Metadata } from "next";
import { Listing, parseFilters, type SP } from "@/components/shop/listing";
export const metadata: Metadata = { title: "Recherche", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams, { q } = parseFilters(sp);
  return <><header className="wrap pb-8 pt-12 md:pt-16"><h1 className="t2">{q ? <>Résultats pour « {q} »</> : "Tous les produits"}</h1>
    <form action="/recherche" role="search" className="mt-8 flex max-w-xl gap-3"><input type="search" name="q" defaultValue={q} aria-label="Rechercher" className="champ" /><button className="btn btn-noir">Rechercher</button></form></header><Listing base={{}} path="/recherche" sp={sp} /></>;
}
