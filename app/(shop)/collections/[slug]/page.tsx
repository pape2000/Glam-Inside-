import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs, Img } from "@/components/ui";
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
  const { c, parent } = r, group = parent ?? c, chips = group.children.length ? [{ name: `Tout voir`, slug: group.slug, image_id: group.image_id, on: !parent }, ...group.children.map((x) => ({ ...x, on: x.slug === slug }))] : undefined;
  return (
    <>
      <header className="bg-ivoire"><div className="wrap grid grid-cols-[1fr_minmax(0,34%)] gap-x-6 lg:grid-cols-[1fr_minmax(0,30rem)] lg:gap-x-16">
        <div className="flex flex-col justify-between py-7 md:py-10 lg:min-h-[21rem]"><Crumbs items={[{ name: "Accueil", href: "/" }, ...(parent ? [{ name: parent.name, href: `/collections/${parent.slug}` }] : []), { name: c.name }]} /><div className="mt-10"><h1 className="t1 max-sm:text-[2.1rem]">{c.name}</h1>{c.description && <p className="mt-4 max-w-md text-pierre md:text-lg">{c.description}</p>}</div></div>
        <div className={`relative -mr-[clamp(1.25rem,4vw,4rem)] min-h-44 overflow-hidden lg:mr-0 ${c.image_clear ? "" : "rounded-tl-[clamp(1.75rem,4vw,3.5rem)]"}`}><Img framed id={c.image_id} alt="" sizes="(min-width:1024px) 30rem, 36vw" priority className={`absolute inset-0 h-full w-full mix-blend-multiply ${c.image_clear ? "object-contain py-4" : "object-cover"}`} /></div>
      </div></header>
      <Listing base={{ category: slug }} path={`/collections/${slug}`} sp={await searchParams} chips={chips} />
    </>
  );
}
