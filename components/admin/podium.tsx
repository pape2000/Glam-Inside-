import Link from "next/link";
import { Icon, src } from "@/components/ui";
import { formatPrice } from "@/lib/pricing";
export type Vendu = { id: number | null; name: string; image: string | null; qty: number; value: number; share: number };
const RANG = ["Première place", "Deuxième place", "Troisième place"], nb = (n: number) => new Intl.NumberFormat("fr-FR").format(n);
/** Les trois produits les plus vendus, tirés des commandes. Une place sans vente reste vide : rien n'est inventé pour la remplir. */
export function Podium({ data }: { data: Vendu[] }) {
  return (
    <ol className="grid gap-4 md:grid-cols-3 md:gap-5">{RANG.map((r, i) => { const p = data[i]; if (!p) return <li key={r} className="cadre-s flex min-h-28 items-center gap-5 border border-dashed border-[#cfc8b9] px-6 py-5 md:flex-col md:justify-center md:text-center"><span aria-hidden="true" className="font-display text-4xl leading-none text-[#cbbf9f]">{i + 1}</span><span className="text-[.9375rem] leading-snug text-pierre">{r} à prendre, dès la prochaine vente confirmée</span></li>;
      const carte = "group cadre-s grid h-full grid-cols-[6.75rem_minmax(0,1fr)] border border-trait bg-white transition-colors sm:grid-cols-[10rem_minmax(0,1fr)] md:grid-cols-1 md:grid-rows-[auto_1fr]", corps = <>
        <span className="relative block overflow-hidden bg-ivoire max-md:min-h-full md:aspect-square">{p.image ? <img src={src(p.image, 640)} alt={p.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" /> : <span className="absolute inset-0 grid place-items-center text-or-fonce"><Icon name="box" className="size-7" /></span>}
          <span aria-label={r} className={`absolute left-0 top-0 grid h-11 w-11 place-items-center rounded-br-xl font-display text-xl leading-none md:h-13 md:w-13 md:text-2xl ${i ? "bg-white text-noir" : "bg-noir text-or-clair"}`}>{i + 1}</span></span>
        <span className="flex min-w-0 flex-col p-4 md:p-5"><span className="line-clamp-2 font-medium leading-snug">{p.name}</span><span className="mt-2.5 flex items-baseline gap-2"><span className="font-display text-[2rem] leading-none tabular-nums">{nb(p.qty)}</span><span className="text-sm text-pierre">{p.qty > 1 ? "unités vendues" : "unité vendue"}</span></span>
          <span className="mt-auto pt-3.5"><span className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-trait pt-3"><span className="whitespace-nowrap font-medium tabular-nums">{formatPrice(p.value)}</span><span className="text-sm tabular-nums text-pierre">{p.share} % des ventes</span></span></span></span></>;
      return <li key={r}>{p.id ? <Link href={`/admin/produits/${p.id}`} className={`${carte} hover:border-or`}>{corps}</Link> : <div className={carte}>{corps}</div>}</li>; })}</ol>
  );
}
