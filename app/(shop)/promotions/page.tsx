import type { Metadata } from "next";
import { Listing, type SP } from "@/components/shop/listing";
export const metadata: Metadata = { title: "La sélection précieuse", description: "Parfums, lunettes et accessoires à prix réduit, dans la limite des stocks.", alternates: { canonical: "/promotions" } };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  return <><header className="wrap py-12 md:py-16"><h1 className="t1">La sélection précieuse</h1><p className="mt-5 max-w-xl text-lg text-pierre">Des pièces choisies, à un prix d’exception, tant qu’elles sont là.</p></header><Listing base={{ promo: true }} path="/promotions" sp={await searchParams} /></>;
}
