import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, Crumbs, Price } from "@/components/ui";
import { Grid } from "@/components/shop/card";
import { AddToCart, Gallery } from "@/components/shop/product-ui";
import { getProduct } from "@/lib/shop";
import { getSettings, siteUrl } from "@/lib/settings";
export const revalidate = 300;
export const generateStaticParams = async () => [];
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await getProduct((await params).slug); if (!p) return {};
  const description = (p.description.replace(/\s+/g, " ").slice(0, 155) || `${p.name}, ${(p.kind || "article").toLowerCase()} à découvrir dans notre boutique.`);
  return { title: p.name, description, alternates: { canonical: `/produit/${p.slug}` }, openGraph: { title: p.name, description, images: p.image_id ? [{ url: `/media/${p.image_id}/1080`, alt: p.name }] : undefined } };
}
export default async function Page({ params }: P) {
  const [p, s] = await Promise.all([params.then((x) => getProduct(x.slug)), getSettings()]); if (!p) notFound();
  const notes = p.features.filter((f) => /^Notes? de/.test(f.label)), rest = p.features.filter((f) => !notes.includes(f)), url = `${siteUrl()}/produit/${p.slug}`;
  const ld = { "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description || undefined, sku: p.sku ?? String(p.id), image: p.images.map((i) => `${siteUrl()}/media/${i.id}/1080`), offers: { "@type": "Offer", url, priceCurrency: "XOF", price: p.price, availability: `https://schema.org/${p.available ? "InStock" : "OutOfStock"}` } };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <div className="wrap pt-8"><Crumbs items={[{ name: "Accueil", href: "/" }, ...p.crumbs.map((c) => ({ name: c.name, href: `/collections/${c.slug}` })), { name: p.name }]} /></div>
      <div className="wrap grid gap-10 pb-24 pt-8 lg:grid-cols-[1.15fr_1fr] lg:gap-20">
        <Gallery images={p.images} name={p.name} />
        <div className="lg:sticky lg:top-28 lg:self-start">
          {p.kind && <p className="mb-2 text-pierre">{p.kind}</p>}
          {p.tags.length > 0 && <div className="mb-4 flex gap-2">{p.tags.map((t) => <Badge key={t.id} tone={t.tone}>{t.name}</Badge>)}</div>}
          <h1 className="t2">{p.name}</h1>
          <Price price={p.price} compareAt={p.compare_at} className="mt-5 text-xl" />
          <p className="mt-2 text-sm">{p.available ? "En stock" : "Épuisé"}</p>
          <div className="mt-8"><AddToCart key={p.id} product={{ id: p.id, name: p.name, price: p.price, stock: p.stock, available: p.available }} variants={p.variants} /></div>
          {s.contact.whatsapp && <p className="mt-6"><a className="lien" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${s.contact.whatsapp}?text=${encodeURIComponent(`Bonjour, je souhaite un renseignement sur ${p.name} : ${url}`)}`}>Poser une question sur WhatsApp</a></p>}
          {notes.length > 0 && <section className="mt-12 cadre-s bg-ivoire p-7 md:p-9"><h2 className="t3">Pyramide olfactive</h2><dl className="mt-5 divide-y divide-trait">{["Notes de tête", "Notes de cœur", "Notes de fond"].map((l) => notes.find((n) => n.label === l)).filter((n) => !!n).map((n) => <div key={n!.label} className="grid gap-1 py-4 sm:grid-cols-[8rem_1fr]"><dt className="font-display text-lg">{n!.label.replace("Notes de ", "").replace(/^./, (c) => c.toUpperCase())}</dt><dd>{n!.value}</dd></div>)}</dl></section>}
          {p.description && <section className="mt-12"><h2 className="t3">Description</h2><div className="mt-4 max-w-prose space-y-3 text-pierre">{p.description.split("\n").filter(Boolean).map((l, i) => <p key={i}>{l}</p>)}</div></section>}
          {rest.length > 0 && <section className="mt-12"><h2 className="t3">Caractéristiques</h2><dl className="mt-4 divide-y divide-trait border-y border-trait">{rest.map((f, i) => <div key={i} className="grid grid-cols-[10rem_1fr] gap-4 py-3"><dt className="text-pierre">{f.label}</dt><dd>{f.value}</dd></div>)}</dl></section>}
        </div>
      </div>
      {p.related.length > 0 && <section className="wrap border-t border-trait py-20"><h2 className="t2 mb-12">Dans le même esprit</h2><Grid items={p.related} /></section>}
      {p.suggested.length > 0 && <section className="bg-ivoire py-20"><div className="wrap"><h2 className="t2 mb-12">Pour compléter</h2><Grid items={p.suggested} /></div></section>}
    </>
  );
}
