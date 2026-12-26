"use client";
import Link from "next/link";
import { useState } from "react";
import { Price, src } from "@/components/ui";
import { QuickAdd } from "./quick-add";
type P = { id: number; slug: string; name: string; kind: string; price: number; compare_at: number | null; image_id: string | null; options: boolean; clair: boolean };
const W = [640, 1080, 1600];
/**
 * Paravent : six panneaux de même hauteur. Celui qu'on survole, qu'on touche ou qu'on atteint au clavier s'ouvre en grand et livre la pièce ;
 * les autres se replient sans disparaître. Au téléphone, les panneaux s'empilent et s'ouvrent au toucher.
 */
export function Arrivages({ items }: { items: P[] }) {
  const [i, set] = useState(0);
  return (
    <ul className="paravent flex flex-col gap-2 lg:h-[clamp(30rem,42vw,39rem)] lg:flex-row lg:gap-2.5">{items.map((p, k) => { const open = k === i; return (
      <li key={p.id} data-ouvert={open || undefined} onPointerEnter={(e) => { if (e.pointerType === "mouse") set(k); }} className={`panneau group relative min-w-0 overflow-hidden rounded-md text-noir ${p.clair ? "bg-[#f3efe6]" : "bg-[#15110d]"} ${k === 0 ? "max-lg:rounded-tl-[1.75rem] lg:rounded-tl-[3.5rem]" : ""} ${k === items.length - 1 ? "max-lg:rounded-br-[1.75rem] lg:rounded-br-[3.5rem]" : ""}`}>
        <Link href={`/produit/${p.slug}`} aria-label={p.name} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) set(k); }} onClick={(e) => { if (!open) { e.preventDefault(); set(k); } }} className="absolute inset-0 focus-visible:outline-offset-[-5px]">
          {p.image_id && <img src={src(p.image_id, 640, p.clair)} srcSet={W.map((w) => `${src(p.image_id!, w, p.clair)} ${w}w`).join(", ")} sizes="(min-width: 1024px) 46vw, 92vw" alt="" loading="lazy" decoding="async" className={p.clair ? "piece mix-blend-multiply" : "scene"} />}
          {!p.clair && <span className="ombre absolute inset-0" />}
        </Link>
        <div className={`legende pointer-events-none absolute inset-x-0 bottom-0 p-5 md:p-8 ${p.clair ? "" : "text-white"}`}><p className="text-sm opacity-75">{p.kind}</p><p className="mt-1 max-w-[20ch] font-display text-[clamp(1.45rem,2vw,2rem)] leading-[1.14] tracking-[-.015em]">{p.name}</p><Price price={p.price} compareAt={p.compare_at} className="mt-2.5" /></div>
        <p aria-hidden="true" className={`replie nom pointer-events-none absolute ${p.clair ? "" : "text-white"}`}>{p.name}</p>
        {open && <QuickAdd id={p.id} name={p.name} slug={p.slug} price={p.price} options={p.options} fixe />}
      </li>); })}</ul>
  );
}
