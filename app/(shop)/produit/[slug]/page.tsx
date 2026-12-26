import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Badge, Crumbs, Icon, Price } from "@/components/ui";
import { Grid } from "@/components/shop/card";
import { AddToCart, Gallery } from "@/components/shop/product-ui";
import { formatPrice } from "@/lib/pricing";
import { getProduct, getZones } from "@/lib/shop";
import { blocs, longueur, type Bloc } from "@/lib/texte";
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
  const [p, s, zones] = await Promise.all([params.then((x) => getProduct(x.slug)), getSettings(), getZones()]); if (!p) notFound();
  const text = blocs(p.description), short = longueur(text) <= 260 && text.length < 3, off = p.compare_at && p.available ? Math.round((1 - p.price / p.compare_at) * 100) : 0;
  const fees = zones.filter((z) => !z.onCall).map((z) => z.fee), low = fees.length ? Math.min(...fees) : null, call = zones.some((z) => z.onCall), retours = Object.entries(s.pages).find(([k]) => /retour/.test(k));
  const notes = p.features.filter((f) => /^Notes? de/.test(f.label)), rest = p.features.filter((f) => !notes.includes(f)), url = `${siteUrl()}/produit/${p.slug}`;
  const ld = { "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description || undefined, sku: p.sku ?? String(p.id), image: p.images.map((i) => `${siteUrl()}/media/${i.id}/1080`), offers: { "@type": "Offer", url, priceCurrency: "XOF", price: p.price, availability: `https://schema.org/${p.available ? "InStock" : "OutOfStock"}` } };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <div className="wrap pt-6 md:pt-8"><Crumbs items={[{ name: "Accueil", href: "/" }, ...p.crumbs.map((c) => ({ name: c.name, href: `/collections/${c.slug}` })), { name: p.name }]} /></div>
      <div className="wrap grid gap-9 pb-20 pt-6 md:pb-28 md:pt-8 lg:grid-cols-[1.22fr_1fr] lg:gap-16 xl:gap-24">
        <Gallery images={p.images} name={p.name} />
        <div className="lg:sticky lg:top-28 lg:self-start">
          <div className="mb-3 flex flex-wrap items-center gap-3">{p.kind && <p className="text-pierre">{p.kind}</p>}{p.tags.map((t) => <Badge key={t.id} tone={t.tone}>{t.name}</Badge>)}</div>
          <h1 className="t2 lg:!text-[clamp(2.4rem,3.6vw,3.6rem)]">{p.name}</h1>
          <p className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-1"><Price price={p.price} compareAt={p.compare_at} className="text-[1.45rem] [&>s]:text-[1.0625rem]" />{off >= 5 && <span className="text-or-fonce">−{off} %</span>}</p>
          {short && text.length > 0 && <div className="mt-5 max-w-prose text-pierre"><Texte blocs={text} /></div>}
          <div className="mt-8"><AddToCart key={p.id} product={{ id: p.id, name: p.name, price: p.price, stock: p.stock, available: p.available, image: p.image_id }} variants={p.variants} /></div>
          <ul className="mt-9 divide-y divide-trait border-y border-trait">
            {zones.length > 0 && <Fait icon="truck" t="Livraison">{low !== null ? (low ? `À partir de ${formatPrice(low)} selon votre zone.` : "Offerte dans certaines zones.") : ""}{call ? `${low !== null ? " Ailleurs, les" : "Les"} frais sont convenus avec vous par téléphone.` : ""}</Fait>}
            <Fait icon="receipt" t="Paiement à la livraison">Vous réglez le livreur à la réception.</Fait>
            {s.contact.whatsapp && <Fait icon="phone" t="Un conseil avant de choisir"><a className="underline underline-offset-4 hover:text-noir" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${s.contact.whatsapp}?text=${encodeURIComponent(`Bonjour, je souhaite un renseignement sur ${p.name} : ${url}`)}`}>Poser une question sur WhatsApp</a></Fait>}
          </ul>
          {retours && <p className="mt-4 text-sm text-pierre"><Link href={`/infos/${retours[0]}`} className="underline underline-offset-4 hover:text-noir">{retours[1].title}</Link></p>}
        </div>
      </div>
      {notes.length > 0 && <section aria-labelledby="pyramide" className="sombre bg-noir text-ivoire"><div className="wrap py-16 md:py-24"><h2 id="pyramide" className="t2">Pyramide olfactive</h2><dl className="mt-10 grid border-t border-ivoire/20 md:mt-14 md:grid-flow-col md:auto-cols-fr">{["Notes de tête", "Notes de cœur", "Notes de fond"].map((l) => notes.find((n) => n.label === l)).filter((n) => !!n).map((n) => <div key={n!.label} className="border-b border-ivoire/20 py-7 md:border-b-0 md:border-r md:px-9 md:py-9 md:first:pl-0 md:last:border-r-0"><dt className="t3 text-or-clair">{n!.label.replace("Notes de ", "").replace(/^./, (c) => c.toUpperCase())}</dt><dd className="mt-3 text-lg leading-relaxed text-ivoire/90">{n!.value}</dd></div>)}</dl></div></section>}
      {((!short && text.length > 0) || rest.length > 0) && <section className="bg-ivoire"><div className={`wrap grid gap-x-20 gap-y-14 py-16 md:py-24 ${!short && rest.length ? "lg:grid-cols-[1.4fr_1fr]" : ""}`}>
        {!short && <div className={rest.length ? "" : "grid gap-x-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"}><h2 className="t2">Description</h2><div className={`max-w-[46rem] ${rest.length ? "mt-7" : "mt-7 lg:mt-2"} space-y-4 text-lg [&>p:first-child]:font-display [&>p:first-child]:text-[clamp(1.3rem,1.9vw,1.65rem)] [&>p:first-child]:leading-[1.42]`}><Texte blocs={text} /></div></div>}
        {rest.length > 0 && <div className="max-w-2xl"><h2 className="t2">Caractéristiques</h2><dl className="mt-7 divide-y divide-noir/15 border-y border-noir/15">{rest.map((f, i) => <div key={i} className="grid grid-cols-[minmax(7rem,10rem)_1fr] gap-4 py-3.5"><dt className="text-pierre">{f.label}</dt><dd>{f.value}</dd></div>)}</dl></div>}
      </div></section>}
      {p.related.length > 0 && <section className="wrap py-20 md:py-28"><h2 className="t2 mb-10 md:mb-14">Dans le même esprit</h2><Grid items={p.related} /></section>}
      {p.suggested.length > 0 && <section className="wrap pb-24 md:pb-32"><div className="border-t border-trait pt-20 md:pt-28"><h2 className="t2 mb-10 md:mb-14">Pour compléter</h2><Grid items={p.suggested} /></div></section>}
    </>
  );
}

const Texte = ({ blocs }: { blocs: Bloc[] }) => <>{blocs.map((b, i) => (b.kind === "p" ? <p key={i}>{b.text}</p> : <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-or">{b.items.map((x, k) => <li key={k}>{x}</li>)}</ul>))}</>;
const Fait = ({ icon, t, children }: { icon: string; t: string; children: React.ReactNode }) => <li className="flex gap-4 py-4"><Icon name={icon} className="mt-0.5 size-6 flex-none text-or-fonce" /><div><p className="font-medium">{t}</p><p className="text-[.9375rem] text-pierre">{children}</p></div></li>;
