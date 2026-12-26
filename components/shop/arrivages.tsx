"use client";
import Link from "next/link";
import { useState } from "react";
import { Img, Price } from "@/components/ui";
type P = { id: number; slug: string; name: string; kind: string; price: number; compare_at: number | null; image_id: string | null };
/** Liste et grande photographie : la pièce survolée ou atteinte au clavier s'affiche en grand. */
export function Arrivages({ items }: { items: P[] }) {
  const [i, set] = useState(0), [seen, see] = useState<number[]>([0]), show = (k: number) => { set(k); see((s) => (s.includes(k) ? s : [...s, k])); };
  return (
    <div className="hidden items-center gap-20 lg:grid lg:grid-cols-[1.05fr_1fr] xl:gap-28">
      <ul className="border-t border-current/15">{items.map((p, k) => (
        <li key={p.id} className="border-b border-current/15"><Link href={`/produit/${p.slug}`} onMouseEnter={() => show(k)} onFocus={() => show(k)} className={`grid grid-cols-[1fr_auto] items-center gap-8 py-5 transition-[padding,opacity] duration-500 ease-luxe ${k === i ? "pl-5" : "opacity-55"}`}><span className="min-w-0"><span className="line-clamp-2 font-display text-[clamp(1.45rem,2.1vw,2.05rem)] leading-tight tracking-[-.015em]">{p.name}</span><span className="text-sm">{p.kind}</span></span><Price price={p.price} compareAt={p.compare_at} className="flex-col !items-end" /></Link></li>))}</ul>
      <Link href={`/produit/${items[i].slug}`} tabIndex={-1} aria-hidden="true" className="photo cadre relative block aspect-square">{items.map((p, k) => seen.includes(k) && <Img key={p.id} framed id={p.image_id} alt="" sizes="44vw" className={`absolute inset-0 transition-opacity duration-700 ${k === i ? "opacity-100" : "opacity-0"}`} />)}</Link>
    </div>
  );
}
