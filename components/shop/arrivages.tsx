"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Price, src } from "@/components/ui";
type P = { id: number; slug: string; name: string; kind: string; price: number; compare_at: number | null; image_id: string | null };
const W = [640, 1080, 1600];
/** Liste et grande photographie : la pièce survolée ou atteinte au clavier s'affiche en grand. L'image en place reste tant que la suivante n'est pas prête. */
export function Arrivages({ items }: { items: P[] }) {
  const [i, set] = useState(0), [near, setNear] = useState(false), [ready, setReady] = useState<number[]>([]), [last, setLast] = useState(0), host = useRef<HTMLDivElement>(null);
  const view = ready.includes(i) ? i : last, show = (k: number) => { setLast(view); set(k); };
  useEffect(() => { const el = host.current; if (!el) return; const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); o.disconnect(); } }, { rootMargin: "900px" }); o.observe(el); return () => o.disconnect(); }, []);
  const done = (k: number) => setReady((r) => (r.includes(k) ? r : [...r, k]));
  return (
    <div ref={host} className="hidden items-center gap-20 lg:grid lg:grid-cols-[1.05fr_1fr] xl:gap-28">
      <ul className="border-t border-current/15">{items.map((p, k) => (
        <li key={p.id} className="border-b border-current/15"><Link href={`/produit/${p.slug}`} onMouseEnter={() => show(k)} onFocus={() => show(k)} className={`grid grid-cols-[1fr_auto] items-center gap-8 py-5 transition-[padding,opacity] duration-500 ease-luxe ${k === i ? "pl-5" : "opacity-65"}`}><span className="min-w-0"><span className="line-clamp-2 font-display text-[clamp(1.4rem,1.95vw,1.9rem)] leading-tight tracking-[-.015em]">{p.name}</span><span className="text-sm">{p.kind}</span></span><Price price={p.price} compareAt={p.compare_at} className="flex-col !items-end" /></Link></li>))}</ul>
      <Link href={`/produit/${items[i].slug}`} tabIndex={-1} aria-hidden="true" className="photo cadre relative block aspect-square">{near && items.map((p, k) => p.image_id && <img key={p.id} ref={(el) => { if (el?.complete && el.naturalWidth) done(k); }} src={src(p.image_id, 640, true)} srcSet={W.map((w) => `${src(p.image_id!, w, true)} ${w}w`).join(", ")} sizes="44vw" alt="" width={800} height={800} decoding="async" onLoad={() => done(k)} className={`absolute inset-0 transition-opacity duration-700 ${k === view && ready.includes(k) ? "opacity-100" : "opacity-0"}`} />)}</Link>
    </div>
  );
}
