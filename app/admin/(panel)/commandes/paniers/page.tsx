import type { Metadata } from "next";
import Link from "next/link";
import { Empty, fmtDate, Head, OrderTabs, Pager, Panel, Pill } from "@/components/admin/ui";
import { Icon, src } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { comptes, ETATS, etatSql, resumePaniers, type Etat } from "@/lib/paniers";
import { formatPrice } from "@/lib/pricing";
export const metadata: Metadata = { title: "Paniers" };
const N = 25, TUILES: [Etat, string, string][] = [["abandonne", "Paniers abandonnés", "Sans activité depuis une heure"], ["encours", "En cours de commande", "Formulaire ouvert, moins d'une heure"], ["cree", "Paniers créés", "Produits ajoutés, moins d'une heure"], ["commande", "Commandes confirmées", "Paniers devenus des commandes"]];
const VIDE: Record<Etat, [string, string]> = { abandonne: ["Aucun panier abandonné", "Un panier arrive ici tout seul, une heure après la dernière activité du visiteur, s'il n'a pas commandé."], encours: ["Personne ne commande en ce moment", "Un panier apparaît ici dès que le visiteur ouvre le formulaire de commande."], cree: ["Aucun panier récent", "Un panier apparaît ici dès qu'un visiteur ajoute un produit."], commande: ["Aucune commande pour l'instant", "Un panier passe ici au moment où le client confirme sa commande."] };
type I = { name: string; variant: string | null; q: number; image: string | null };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin(); const sp = await searchParams, page = Math.max(1, Math.min(9999, Number(sp.page) || 1)), etat = (Object.hasOwn(ETATS, sp.etat ?? "") ? sp.etat : "abandonne") as Etat;
  const [r, rows] = await Promise.all([resumePaniers(), sql`select c.*, o.id oid, o.subtotal, (select jsonb_agg(jsonb_build_object('name', p.name, 'variant', v.name, 'q', i.quantity, 'image', p.image_id) order by i.id) from cart_items i join product_cards p on p.id = i.product_id left join product_variants v on v.id = i.variant_id where i.cart_id = c.id) items,
      (select sum(i.quantity * coalesce(v.price, p.price))::int from cart_items i join products p on p.id = i.product_id left join product_variants v on v.id = i.variant_id where i.cart_id = c.id) valeur
    from carts c left join orders o on o.cart_id = c.id where ${comptes()} and ${etatSql()} = ${etat} order by c.updated_at desc limit ${N} offset ${(page - 1) * N}`]);
  return (
    <><Head title="Commandes" text="Chaque panier est dans un seul état à la fois, mis à jour automatiquement." /><OrderTabs current="/admin/commandes/paniers" />
      <nav aria-label="État des paniers" className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{TUILES.map(([k, l, h]) => <Link key={k} href={`/admin/commandes/paniers?etat=${k}`} scroll={false} aria-current={k === etat ? "true" : undefined} className="rounded-xl border border-trait bg-white p-4 transition-colors hover:border-or aria-[current=true]:border-noir aria-[current=true]:ring-1 aria-[current=true]:ring-noir sm:p-5"><span className="block text-[.9375rem] leading-snug">{l}</span><span className="mt-1.5 block font-display text-[1.9rem] leading-tight tabular-nums">{r[k].n}</span><span className="mt-0.5 block text-sm tabular-nums">{formatPrice(r[k].valeur)}</span><span className="mt-1.5 block text-sm leading-snug text-pierre max-sm:hidden">{h}</span></Link>)}</nav>
      <Panel title={TUILES.find(([k]) => k === etat)![1]}>{rows.length ? <><ul className="-mx-2 divide-y divide-trait md:-mx-3">{rows.map((c) => { const items = c.items as I[], n = items.reduce((s, i) => s + i.q, 0), qui = c.customer_name || c.phone; return (
        <li key={c.id}><Link href={etat === "commande" && c.oid ? `/admin/commandes/${c.oid}` : `/admin/commandes/paniers/${c.id}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-lg px-2 py-4 hover:bg-[#fbf8f2] md:grid-cols-[4.75rem_minmax(0,1.1fr)_minmax(0,1.4fr)_8.5rem_1rem] md:gap-x-5 md:px-3">
          <span className="relative block size-15"><span className="block size-15 overflow-hidden rounded-lg bg-ivoire">{items[0].image && <img src={src(items[0].image, 320, true)} alt="" loading="lazy" className="h-full w-full object-cover" />}</span>{items.length > 1 && <span className="absolute -bottom-1.5 -right-1.5 rounded-md bg-noir px-1.5 py-0.5 text-xs font-medium tabular-nums text-ivoire" aria-label={`et ${items.length - 1} autre${items.length > 2 ? "s" : ""}`}>+{items.length - 1}</span>}</span>
          <span className="min-w-0"><span className={`block md:truncate ${qui ? "font-medium" : "text-pierre"}`}>{etat === "commande" && c.oid ? `N° ${c.oid} · ` : ""}{qui || "Client non identifié"}</span><span className="block text-sm leading-snug text-pierre md:truncate">{c.phone && c.customer_name ? c.phone : c.phone || c.customer_name ? "Coordonnées partielles" : "Sans coordonnées"}</span></span>
          <span className="min-w-0 text-[.9375rem] max-md:order-4 max-md:col-span-3"><span className="line-clamp-2">{items.map((i) => `${i.q} × ${i.name}${i.variant ? ` (${i.variant})` : ""}`).join(", ")}</span><span className="block text-sm text-pierre">{etat === "commande" ? "Commandé le" : "Dernière activité le"} {fmtDate(c.updated_at)}</span></span>
          <span className="text-right"><span className="block whitespace-nowrap font-medium tabular-nums">{formatPrice(c.subtotal ?? c.valeur)}</span><span className="block text-sm text-pierre">{n} article{n > 1 ? "s" : ""}</span>{c.recovery === "contacted" && <Pill tone="info">Relancé</Pill>}{c.recovery === "recovered" && <Pill tone="ok">Récupéré</Pill>}</span>
          <Icon name="chevron" className="size-4 text-pierre max-md:hidden" /></Link></li>); })}</ul>
        <Pager page={page} pages={Math.ceil(r[etat].n / N)} total={r[etat].n} noun="panier" href={(p) => `/admin/commandes/paniers?etat=${etat}&page=${p}`} /></> : <Empty title={VIDE[etat][0]} text={VIDE[etat][1]} icon="bag" />}</Panel></>
  );
}
