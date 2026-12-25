"use client";
import { useRouter } from "next/navigation";
export function SortSelect({ value, base }: { value: string; base: string }) {
  const router = useRouter();
  return <label className="flex items-center gap-2 text-sm"><span className="sr-only sm:not-sr-only">Trier par</span><select value={value} onChange={(e) => router.push(e.target.value ? `${base}${base.includes("?") ? "&" : "?"}tri=${e.target.value}` : base)} className="min-h-11 border-0 bg-transparent pr-1 font-medium" aria-label="Trier par"><option value="">Notre sélection</option><option value="nouveautes">Nouveautés</option><option value="prix-asc">Prix croissant</option><option value="prix-desc">Prix décroissant</option><option value="ventes">Meilleures ventes</option></select></label>;
}
