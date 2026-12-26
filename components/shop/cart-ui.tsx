"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon, src } from "@/components/ui";
import { formatPrice } from "@/lib/pricing";
import type { CartLine, CartView } from "@/lib/cart";
import { cartAction, openCart, removeLine, setQty, undoRemove, useCart } from "./store";

const pieces = (n: number) => `${n} pièce${n > 1 ? "s" : ""}`;
export function Qty({ value, max, onChange, disabled, label }: { value: number; max: number; onChange: (n: number) => void; disabled?: boolean; label: string }) {
  const b = "grid h-full w-10 place-items-center transition-colors max-xs:w-9 sm:w-11 hover:text-or-fonce disabled:text-noir/25";
  return (
    <div role="group" aria-label={`Quantité, ${label}`} className="inline-flex h-11 items-stretch rounded-[.3rem] rounded-br-[.9rem] rounded-tl-[.9rem] border border-[#c8c3b9] bg-white text-noir">
      <button type="button" className={b} aria-label="Diminuer" disabled={disabled || value <= 1} onClick={() => onChange(value - 1)}><Icon name="minus" className="size-4" /></button>
      <span className="grid min-w-7 place-items-center font-medium tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className={b} aria-label="Augmenter" disabled={disabled || value >= max} onClick={() => onChange(value + 1)}><Icon name="plus" className="size-4" /></button>
    </div>
  );
}
/** Une pièce du panier. « serre » : version du volet et du récapitulatif de commande. */
function Line({ l, serre }: { l: CartLine; serre?: boolean }) {
  const { busy } = useCart(), href = `/produit/${l.slug}`;
  return (
    <li className={`grid py-5 [animation:entree_.35s_var(--ease-luxe)_both] ${serre ? "grid-cols-[5.75rem_1fr] gap-4" : "grid-cols-[5.75rem_1fr] gap-4 xs:grid-cols-[6.5rem_1fr] sm:grid-cols-[10.5rem_1fr] sm:gap-8 sm:py-7"}`}>
      <Link href={href} className="photo cadre-s block aspect-square self-start" tabIndex={-1} aria-hidden="true"><img src={l.imageId ? src(l.imageId, serre ? 320 : 640, true) : "/brand/mark.png"} alt="" width={320} height={320} loading="lazy" /></Link>
      <div className="flex min-w-0 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 pt-0.5"><Link href={href} className={`nom underline-offset-4 hover:underline ${serre ? "" : "sm:text-[.9375rem]"}`}>{l.name}</Link>{l.variant && <p className="mt-0.5 text-sm text-pierre">{l.variant}</p>}
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-sm tabular-nums text-pierre"><span>{formatPrice(l.unitPrice)}{l.quantity > 1 ? " la pièce" : ""}</span>{l.compareAt && <><span className="sr-only">au lieu de</span><s className="opacity-75">{formatPrice(l.compareAt)}</s></>}</p></div>
          <button type="button" aria-label={`Retirer ${l.name}`} title="Retirer" disabled={busy} onClick={() => removeLine(l)} className="-mr-3 -mt-2 grid size-11 flex-none place-items-center text-pierre transition-colors hover:text-alerte"><Icon name="trash" className="size-5" /></button>
        </div>
        {!l.available && <p role="alert" className="mt-2 text-sm text-alerte">{l.max ? `Il en reste ${l.max}. Réduisez la quantité.` : "Plus disponible. Retirez cet article pour continuer."}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-2 pt-4 sm:gap-x-4">
          {l.max > 0 ? <Qty value={l.quantity} max={l.max} label={l.name} disabled={busy} onChange={(n) => setQty(l.id, n)} /> : <span />}
          <p className={`whitespace-nowrap tabular-nums ${serre ? "font-medium" : "font-display text-[1.15rem] max-xs:font-sans max-xs:text-base max-xs:font-medium sm:text-[1.45rem]"}`}><span className="sr-only">Total de la ligne : </span>{formatPrice(l.unitPrice * l.quantity)}</p>
        </div>
        {l.max > 0 && l.max <= 3 && l.quantity >= l.max && l.available && <p className="mt-2 text-sm text-pierre">{l.max === 1 ? "Dernière pièce disponible." : `Nos ${l.max} dernières pièces.`}</p>}
      </div>
    </li>
  );
}
export function Lines({ cart, serre }: { cart: CartView; serre?: boolean }) {
  return <ul className="divide-y divide-trait">{cart.lines.map((l) => <Line key={l.id} l={l} serre={serre} />)}</ul>;
}
/** Un retrait se rattrape : le produit revient d'un geste, avec sa quantité. */
export function Undo({ className = "" }: { className?: string }) {
  const { removed } = useCart();
  return <div role="status" className={className}>{removed && <p key={removed.at} className="flex items-center justify-between gap-4 rounded-md bg-champagne px-4 py-1.5 text-[.9375rem] [animation:entree_.3s_var(--ease-luxe)_both]"><span className="min-w-0 truncate">{removed.line.name} retiré</span><button type="button" className="min-h-11 flex-none font-medium underline underline-offset-4" onClick={undoRemove}>Annuler</button></p>}</div>;
}
export function PromoCode({ cart }: { cart: CartView }) {
  const { busy } = useCart(), [v, setV] = useState(""), bad = !!(cart.code && cart.codeError), [open, setOpen] = useState(false);
  if (cart.code && !cart.codeError) return <p className="flex items-center justify-between gap-4 text-[.9375rem]"><span className="flex items-center gap-2.5"><Icon name="percent" className="size-5 flex-none text-or" /><span><strong className="font-medium">{cart.code}</strong> {cart.promotion?.code === cart.code ? "appliqué" : "accepté, une promotion plus avantageuse s'applique"}</span></span><button type="button" className="min-h-11 flex-none underline underline-offset-4" disabled={busy} onClick={() => cartAction({ action: "code", code: null })}>Retirer</button></p>;
  if (!open && !bad) return <button type="button" className="flex min-h-11 w-full items-center gap-2.5 text-left text-[.9375rem]" onClick={() => setOpen(true)}><Icon name="percent" className="size-5 flex-none text-or" /><span className="lien">Ajouter un code promotionnel</span></button>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) cartAction({ action: "code", code: v }); }}>
      <label htmlFor="code" className="etiq">Code promotionnel</label>
      <div className="flex gap-2"><input id="code" autoFocus={open} value={v} onChange={(e) => setV(e.target.value)} autoComplete="off" autoCapitalize="characters" className="champ uppercase" aria-invalid={bad} aria-describedby="code-err" /><button className="btn btn-trait !min-h-12 !px-5" disabled={busy}>Appliquer</button></div>
      <p id="code-err" role="status" className={`text-sm text-alerte [.sombre_&]:text-[#f0b3a6] ${bad ? "mt-2" : ""}`}>{bad ? `${cart.code} : ${cart.codeError}` : ""}</p>
    </form>
  );
}
export function Totals({ cart, final }: { cart: CartView; final?: boolean }) {
  const { sync } = useCart(), fixed = cart.zones.filter((z) => !z.onCall), min = fixed.length ? Math.min(...fixed.map((z) => z.fee)) : null, gain = cart.lines.reduce((s, l) => s + (l.compareAt ? (l.compareAt - l.unitPrice) * l.quantity : 0), 0), hors = cart.shippingPending || (cart.shipping === null && !final);
  const Row = "flex items-baseline justify-between gap-6";
  return (
    <dl aria-busy={sync} className={`space-y-3 tabular-nums transition-opacity duration-200 ${sync ? "opacity-55" : ""}`}>
      <div className={Row}><dt className="opacity-75">Sous-total <span className="text-sm">({pieces(cart.count)})</span></dt><dd>{formatPrice(cart.subtotal)}</dd></div>
      {cart.discount > 0 && <div className={`${Row} text-or-fonce [.sombre_&]:text-or-clair`}><dt>Remise{cart.promotion ? ` · ${cart.promotion.code ?? cart.promotion.name}` : ""}</dt><dd>−{formatPrice(cart.discount)}</dd></div>}
      <div className={Row}><dt className="opacity-75">Livraison</dt><dd className="text-right">{cart.shippingPending ? "À confirmer avec vous" : cart.shipping === 0 ? "Offerte" : cart.shipping !== null ? formatPrice(cart.shipping) : min === null ? "Selon la zone" : `Dès ${formatPrice(min)}`}</dd></div>
      <div className="flex items-baseline justify-between gap-6 border-t border-current/20 pt-4"><dt className="font-medium">{hors ? "Total hors livraison" : "Total"}</dt><dd className="whitespace-nowrap font-display text-[1.4rem] leading-tight xs:text-[1.65rem]">{formatPrice(cart.total)}</dd></div>
      {gain > 0 && <div className="flex items-baseline justify-between gap-6 text-sm text-or-fonce [.sombre_&]:text-or-clair"><dt>Vous économisez</dt><dd>{formatPrice(gain + cart.discount)}</dd></div>}
    </dl>
  );
}
export const Vide = ({ h = "h2" }: { h?: "h1" | "h2" }) => { const H = h; return <div className="grid justify-items-center gap-5 text-center"><span className="grid size-20 place-items-center rounded-lg rounded-br-[1.75rem] rounded-tl-[1.75rem] bg-ivoire text-or-fonce"><Icon name="bag" className="size-8" /></span><H className={h === "h1" ? "t2" : "t3"}>Votre panier est vide</H><p className="max-w-xs text-pierre">Un parfum, une montre, une paire de lunettes : il y a sûrement une pièce pour vous.</p><Link href="/collections" className="btn btn-noir mt-2">Découvrir les collections</Link></div>; };
export function CartDrawer() {
  const { cart, open, error } = useCart(), ref = useRef<HTMLDialogElement>(null), stop = !!cart?.lines.some((l) => !l.available);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} aria-label="Panier" className="tiroir fixed inset-y-0 left-auto right-0 h-dvh w-[min(31rem,100vw)] bg-blanc" onClose={() => openCart(false)} onClick={(e) => e.target === ref.current && openCart(false)}>
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-trait px-5 py-4 sm:px-7"><h2 className="t3">Votre panier{!!cart?.count && <span className="ml-3 font-sans text-sm tracking-normal text-pierre">{pieces(cart.count)}</span>}</h2><button type="button" onClick={() => openCart(false)} aria-label="Fermer le panier" className="-mr-3 grid size-12 place-items-center"><Icon name="close" className="size-6" /></button></div>
        {error && <p role="alert" className="bg-champagne px-5 py-3 text-[.9375rem] sm:px-7">{error}</p>}
        <Undo className="px-5 sm:px-7 [&>p]:mt-3" />
        {cart?.lines.length ? (
          <><div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-7"><Lines cart={cart} serre /></div>
            <div className="space-y-5 border-t border-or/50 bg-ivoire px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-7"><Totals cart={cart} />
              <div className="grid gap-1.5">{stop ? <Link href="/panier" className="btn btn-noir">Vérifier mon panier</Link> : <Link href="/commande" className="btn btn-noir">Passer la commande</Link>}<Link href="/panier" className="grid min-h-11 place-items-center text-[.9375rem]"><span className="lien">Voir le panier</span></Link></div></div></>
        ) : <div className="grid flex-1 place-content-center px-8">{cart ? <Vide /> : <p role="status" className="text-pierre">Chargement du panier</p>}</div>}
      </div>
    </dialog>
  );
}
