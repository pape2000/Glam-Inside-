"use client";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { destroyProduct, duplicateProduct, moveProducts, setStock } from "@/app/admin/actions/catalog";
import { Icon, src } from "@/components/ui";
import { formatPrice } from "@/lib/pricing";
import { Act, toast } from "./client";
import { Pill, prodStatus, T } from "./ui";
type R = { id: number; name: string; slug: string; kind: string; price: number; compare_at: number | null; stock: number | null; status: string; available: boolean; featured: boolean; image_id: string | null; variant_count: number };
export function ProductTable({ rows, view }: { rows: R[]; view: string }) {
  const [sel, set] = useState<number[]>([]), many = sel.length > 0, back = ["archived", "deleted", "disabled"].includes(view);
  return (
    <>
      <div className={`mb-4 flex flex-wrap items-center gap-2 ${many ? "" : "hidden"}`}><span className="mr-2">{sel.length} sélectionné{sel.length > 1 ? "s" : ""}</span>
        {back ? <Act run={() => moveProducts(sel, "reactivate").then((r) => (set([]), r))}>Réactiver</Act> : <><Act run={() => moveProducts(sel, "published").then((r) => (set([]), r))}>Publier</Act><Act run={() => moveProducts(sel, "sold_out").then((r) => (set([]), r))}>Marquer épuisé</Act><Act run={() => moveProducts(sel, "disabled").then((r) => (set([]), r))}>Désactiver</Act><Act run={() => moveProducts(sel, "archived").then((r) => (set([]), r))}>Archiver</Act></>}
        {view !== "deleted" && <Act className="abtn abtn-d" run={() => moveProducts(sel, "deleted").then((r) => (set([]), r))} title="Mettre à la corbeille ?" confirm="Les produits quittent la boutique. Vous pourrez les réactiver depuis la corbeille.">Corbeille</Act>}</div>
      <div className="cartes-p"><T min="47rem" head={[<input key="a" type="checkbox" aria-label="Tout sélectionner" className="size-4.5 accent-noir" checked={sel.length === rows.length} onChange={(e) => set(e.target.checked ? rows.map((r) => r.id) : [])} />, "Produit", "Prix", "Stock", "État", ""]}>
        {rows.map((p) => { const [l, t] = p.status === "published" && !p.available ? ["Épuisé (stock)", "attente"] : prodStatus[p.status]; const off = ["archived", "disabled", "deleted", "sold_out"].includes(p.status); return (
          <tr key={p.id}><td className="w-10"><input type="checkbox" aria-label={`Sélectionner ${p.name}`} className="size-4.5 accent-noir" checked={sel.includes(p.id)} onChange={(e) => set(e.target.checked ? [...sel, p.id] : sel.filter((x) => x !== p.id))} /></td>
            <td><Link href={`/admin/produits/${p.id}`} className="flex items-center gap-4 hover:underline"><span className="size-14 flex-none overflow-hidden rounded-lg bg-ivoire">{p.image_id && <img src={src(p.image_id, 320, true)} alt="" loading="lazy" className="h-full w-full object-cover" />}</span><span><span className="font-medium">{p.name}</span>{p.featured && <Icon name="star" className="ml-1.5 inline size-4 text-or" />}<span className="block text-sm text-pierre">{p.kind || "Sans catégorie"}</span></span></Link></td>
            <td className="whitespace-nowrap tabular-nums">{formatPrice(p.price)}{p.compare_at && <s className="block text-sm text-pierre">{formatPrice(p.compare_at)}</s>}</td><td className="tabular-nums">{p.variant_count ? `${p.variant_count} variante${p.variant_count > 1 ? "s" : ""}` : <StockCell key={`${p.id}-${p.stock}`} id={p.id} name={p.name} stock={p.stock} locked={p.status === "deleted"} />}</td><td><Pill tone={t}>{l}</Pill></td>
            <td className="whitespace-nowrap text-right">{off && <Act run={() => moveProducts([p.id], "reactivate")} className="abtn mr-1">Réactiver</Act>}{["published", "sold_out"].includes(p.status) && <a className="aicon" href={`/produit/${p.slug}`} target="_blank" aria-label="Voir sur la boutique" title="Voir sur la boutique"><Icon name="eye" /></a>}<Act run={() => duplicateProduct(p.id)} className="aicon" label="Dupliquer" goto="/admin/produits/:id"><Icon name="copy" /></Act>
              {p.status === "deleted" ? <Act className="aicon" label="Supprimer définitivement" run={(v) => destroyProduct(p.id, v)} typed={p.name} title="Supprimer définitivement ?" confirm="La fiche et ses photographies seront effacées. Cette action est irréversible."><Icon name="trash" /></Act> : <Act className="aicon" label="Mettre à la corbeille" run={() => moveProducts([p.id], "deleted")} title={`Mettre ${p.name} à la corbeille ?`} confirm="Le produit quitte la boutique. Vous pourrez le réactiver depuis la corbeille."><Icon name="trash" /></Act>}</td></tr>); })}
      </T></div>
    </>
  );
}
/** Un clic sur la quantité la rend modifiable : Entrée ou un clic ailleurs enregistre, Échap annule. */
function StockCell({ id, name, stock, locked }: { id: number; name: string; stock: number | null; locked: boolean }) {
  const [edit, set] = useState(false), [busy, start] = useTransition(), done = useRef(false), label = stock === null ? "Non suivi" : String(stock);
  if (locked) return <>{label}</>;
  if (!edit) return <button type="button" disabled={busy} onClick={() => { done.current = false; set(true); }} aria-label={`Modifier le stock de ${name}, actuellement ${label}`} title="Modifier la quantité" className={`-ml-2.5 min-h-10 min-w-14 rounded-md border border-transparent px-2.5 text-left hover:border-[#cfcac0] hover:bg-white ${stock === 0 ? "text-alerte" : stock !== null && stock <= 2 ? "font-medium text-or-fonce" : ""}`}>{busy ? "…" : label}</button>;
  const save = (v: string) => { if (done.current) return; done.current = true; set(false); if (v.trim() !== String(stock ?? "")) start(async () => { toast(await setStock(id, v)); }); };
  return <input autoFocus inputMode="numeric" defaultValue={stock ?? ""} placeholder="Non suivi" aria-label={`Stock de ${name}`} onFocus={(e) => e.target.select()} onBlur={(e) => save(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(e.currentTarget.value); } if (e.key === "Escape") { done.current = true; set(false); } }} className="champ -ml-2.5 !min-h-10 !w-24 !px-2.5 !py-1" />;
}
