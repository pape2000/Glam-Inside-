import Link from "next/link";
import type { Card as C } from "@/lib/shop";
import { Badge, Img, Price } from "@/components/ui";

export function ProductCard({ p, sizes = "(min-width: 1280px) 21vw, (min-width: 768px) 30vw, 46vw", priority, large }: { p: C; sizes?: string; priority?: boolean; large?: boolean }) {
  const off = p.compare_at ? Math.round((1 - p.price / p.compare_at) * 100) : 0;
  return (
    <article className={`carte group relative ${large ? "flex h-full flex-col" : ""}`}>
      <div className={`photo ${large ? "cadre aspect-square md:aspect-auto md:min-h-0 md:flex-1" : "cadre-s aspect-square"}`}>
        <Img id={p.image_id} alt={p.name} sizes={sizes} priority={priority} className={`zoom ${large ? "md:absolute md:inset-0" : ""} ${p.available ? "" : "opacity-55"}`} />
        <div className="absolute bottom-0 left-0 flex flex-wrap gap-1.5 p-3">
          {!p.available && <Badge tone="ivoire">Épuisé</Badge>}{p.tags.slice(0, 2).map((t) => <Badge key={t.id} tone={t.tone}>{t.name}</Badge>)}{p.available && off >= 5 && <Badge tone="noir">−{off} %</Badge>}
        </div>
      </div>
      <h3 className="nom mt-4"><Link href={`/produit/${p.slug}`} className="after:absolute after:inset-0 group-hover:text-or-fonce">{p.name}</Link></h3>
      <Price price={p.price} compareAt={p.compare_at} className="mt-1 text-[.9375rem]" />
    </article>
  );
}
export const Grid = ({ items, eager = 0, cols = 4 }: { items: C[]; eager?: number; cols?: 3 | 4 }) => (
  <ul className={`grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 md:gap-y-14 ${cols === 4 ? "xl:grid-cols-4" : ""}`}>{items.map((p, i) => <li key={p.id}><ProductCard p={p} priority={i < eager} /></li>)}</ul>
);
