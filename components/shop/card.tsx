import Link from "next/link";
import type { Card as C } from "@/lib/shop";
import { Badge, Img, Price } from "@/components/ui";
import { QuickAdd } from "./quick-add";

/** Carte produit : photo cadrée, étiquettes discrètes, type, nom, prix. Même gabarit partout dans la boutique. */
export function ProductCard({ p, sizes = "(min-width: 1280px) 21vw, (min-width: 768px) 30vw, 46vw", priority, large }: { p: C; sizes?: string; priority?: boolean; large?: boolean }) {
  const off = p.available && p.compare_at ? Math.round((1 - p.price / p.compare_at) * 100) : 0;
  return (
    <article className="carte group relative flex h-full flex-col">
      <div className="photo cadre-s aspect-square">
        <Link href={`/produit/${p.slug}`} tabIndex={-1} aria-hidden="true" className="block h-full"><Img framed id={p.image_id} alt={p.name} sizes={sizes} priority={priority} className={`zoom ${p.available ? "" : "opacity-50"}`} />{p.available && p.image2_id && <Img framed id={p.image2_id} alt="" sizes={sizes} className="dos max-md:hidden" />}</Link>
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">{!p.available && <Badge tone="blanc">Épuisé</Badge>}</div>
        {p.available && <QuickAdd id={p.id} name={p.name} slug={p.slug} price={p.price} options={p.variant_count > 0} />}
      </div>
      <div className={`flex flex-1 flex-col pt-4 ${large ? "md:pt-6" : ""}`}>
        {/* Les étiquettes se lisent sous la photo : elles ne cachent jamais le produit. */}
        {(p.kind || p.tags.length > 0) && <div className="flex min-h-6 flex-wrap items-center gap-x-2.5 gap-y-1"><p className="text-[.8125rem] leading-6 text-pierre">{p.kind}</p>{p.tags.slice(0, 2).map((t, i) => <span key={t.id} className={i ? "hidden md:flex" : "flex"}><Badge small tone={t.tone}>{t.name}</Badge></span>)}</div>}
        <h3 className={`mt-0.5 ${large ? "t3" : "nom line-clamp-2"}`}><Link href={`/produit/${p.slug}`} className="underline-offset-4 hover:underline">{p.name}</Link></h3>
        <p className={`mt-1.5 flex flex-wrap items-baseline gap-x-2.5 ${large ? "text-lg" : "text-[.9375rem]"}`}><Price price={p.price} compareAt={p.compare_at} className="[&>span:not(.sr-only)]:font-medium" />{off >= 5 && <span className="text-[.8125rem] text-or-fonce max-sm:hidden">−{off} %</span>}</p>
      </div>
    </article>
  );
}
export const Grid = ({ items, eager = 0, cols = 4 }: { items: C[]; eager?: number; cols?: 3 | 4 }) => (
  <ul className={`grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 md:gap-y-14 ${cols === 4 ? "xl:grid-cols-4" : ""}`}>{items.map((p, i) => <li key={p.id}><ProductCard p={p} priority={i < eager} /></li>)}</ul>
);
