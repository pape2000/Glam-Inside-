import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/ui";
import { Listing, type SP } from "@/components/shop/listing";
import { getCategories } from "@/lib/shop";
type P = { params: Promise<{ slug: string }>; searchParams: Promise<SP> };
const find = async (slug: string) => { for (const c of await getCategories()) { if (c.slug === slug) return { c, parent: null }; const s = c.children.find((x) => x.slug === slug); if (s) return { c: s, parent: c }; } return null; };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params, r = await find(slug); if (!r) return {};
  return { title: r.c.name, description: r.c.description || `${r.c.name} : ${r.c.count} produits à découvrir, livrés chez vous.`, alternates: { canonical: `/collections/${slug}` }, openGraph: r.c.image_id ? { images: [`/media/${r.c.image_id}/1080`] } : undefined };
}
export default async function Page({ params, searchParams }: P) {
  const { slug } = await params, r = await find(slug); if (!r) notFound();
  return (
    <>
      <header className="wrap pb-10 pt-8 md:pb-14 md:pt-12"><Crumbs items={[{ name: "Accueil", href: "/" }, ...(r.parent ? [{ name: r.parent.name, href: `/collections/${r.parent.slug}` }] : []), { name: r.c.name }]} /><h1 className="t1 mt-7">{r.c.name}</h1>{r.c.description && <p className="mt-5 max-w-xl text-lg text-pierre">{r.c.description}</p>}</header>
      <Listing base={{ category: slug }} path={`/collections/${slug}`} sp={await searchParams} chips={r.c.children.length ? r.c.children : r.parent?.children.filter((x) => x.slug !== slug)} />
    </>
  );
}
