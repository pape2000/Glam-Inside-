import type { Metadata } from "next";
import { Listing, type SP } from "@/components/shop/listing";
export const metadata: Metadata = { title: "La sélection précieuse", description: "Parfums, lunettes et accessoires à prix réduit, dans la limite des stocks.", alternates: { canonical: "/promotions" } };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  return <><header className="sombre mb-4 bg-noir text-ivoire"><div className="wrap grid items-end gap-x-16 gap-y-5 py-14 md:py-20 lg:grid-cols-[auto_minmax(0,21rem)] lg:justify-between"><h1 className="t1">La sélection précieuse</h1><p className="text-lg text-ivoire/80">Des pièces choisies, à un prix d’exception, tant qu’elles sont là.</p></div></header><Listing base={{ promo: true }} path="/promotions" sp={await searchParams} /></>;
}
