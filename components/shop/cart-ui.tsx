"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon, src } from "@/components/ui";
import { formatPrice } from "@/lib/pricing";
import type { CartView } from "@/lib/cart";
import { cartAction, openCart, useCart } from "./store";

export function Qty({ value, max, onChange, disabled, label }: { value: number; max: number; onChange: (n: number) => void; disabled?: boolean; label: string }) {
  const b = "grid size-11 place-items-center disabled:opacity-30";
  return (
    <div role="group" aria-label={`Quantité, ${label}`} className="inline-flex items-center rounded-md border border-[#c8c3b9] bg-white">
      <button type="button" className={b} aria-label="Diminuer" disabled={disabled || value <= 1} onClick={() => onChange(value - 1)}><Icon name="minus" className="size-4" /></button>
      <span className="min-w-7 text-center tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className={b} aria-label="Augmenter" disabled={disabled || value >= max} onClick={() => onChange(value + 1)}><Icon name="plus" className="size-4" /></button>
    </div>
  );
}
export function Lines({ cart }: { cart: CartView }) {
  const { busy } = useCart();
  return (
    <ul className="divide-y divide-trait">
      {cart.lines.map((l) => (
        <li key={l.id} className="grid grid-cols-[5.5rem_1fr] gap-4 py-5 sm:grid-cols-[7rem_1fr] sm:gap-6">
          <Link href={`/produit/${l.slug}`} className="photo cadre-s block aspect-square" tabIndex={-1} aria-hidden="true"><img src={l.imageId ? src(l.imageId, 320, true) : "/brand/mark.png"} alt="" width={320} height={320} loading="lazy" /></Link>
          <div className="flex min-w-0 flex-col">
            <div className="flex justify-between gap-3">
              <div className="min-w-0"><Link href={`/produit/${l.slug}`} className="nom hover:text-or-fonce">{l.name}</Link>{l.variant && <p className="text-sm text-pierre">{l.variant}</p>}<p className="text-sm text-pierre tabular-nums">{formatPrice(l.unitPrice)} l&apos;unité</p></div>
              <p className="whitespace-nowrap font-medium tabular-nums">{formatPrice(l.unitPrice * l.quantity)}</p>
            </div>
            {!l.available && <p role="alert" className="mt-1 text-sm text-alerte">{l.max ? `Il en reste ${l.max}.` : "Plus disponible. Retirez cet article."}</p>}
            <div className="mt-auto flex items-center justify-between pt-3">
              {l.max > 0 ? <Qty value={l.quantity} max={l.max} label={l.name} disabled={busy} onChange={(n) => cartAction({ action: "quantity", id: l.id, quantity: n })} /> : <span />}
              <button className="min-h-11 text-sm text-pierre underline underline-offset-4 hover:text-noir" disabled={busy} onClick={() => cartAction({ action: "quantity", id: l.id, quantity: 0 })}>Retirer<span className="sr-only"> {l.name}</span></button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
export function PromoCode({ cart }: { cart: CartView }) {
  const { busy } = useCart(), [v, setV] = useState("");
  if (cart.code && !cart.codeError) return <p className="flex items-center justify-between text-sm"><span>Code <strong className="font-medium">{cart.code}</strong> {cart.promotion?.code === cart.code ? "appliqué" : "accepté, une promotion plus avantageuse s'applique"}</span><button className="min-h-11 underline underline-offset-4" onClick={() => cartAction({ action: "code", code: null })}>Retirer</button></p>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) cartAction({ action: "code", code: v }); }}>
      <label htmlFor="code" className="etiq">Code promotionnel</label>
      <div className="flex gap-2"><input id="code" value={v} onChange={(e) => setV(e.target.value)} autoComplete="off" autoCapitalize="characters" className="champ uppercase" aria-invalid={!!cart.codeError} aria-describedby="code-err" /><button className="btn btn-trait !min-h-12 !px-5" disabled={busy}>Appliquer</button></div>
      <p id="code-err" role="status" className="mt-1.5 text-sm text-alerte">{cart.code && cart.codeError ? `${cart.code} : ${cart.codeError}` : ""}</p>
    </form>
  );
}
export function Totals({ cart, final }: { cart: CartView; final?: boolean }) {
  const fixed = cart.zones.filter((z) => !z.onCall), min = fixed.length ? Math.min(...fixed.map((z) => z.fee)) : null;
  return (
    <dl className="space-y-2.5 tabular-nums">
      <div className="flex justify-between"><dt>Sous-total</dt><dd>{formatPrice(cart.subtotal)}</dd></div>
      {cart.discount > 0 && <div className="flex justify-between text-ok"><dt>Remise{cart.promotion ? ` · ${cart.promotion.code ?? cart.promotion.name}` : ""}</dt><dd>−{formatPrice(cart.discount)}</dd></div>}
      <div className="flex justify-between"><dt>Livraison</dt><dd className="text-right">{cart.shippingPending ? "À confirmer avec vous" : cart.shipping === 0 ? "Offerte" : cart.shipping !== null ? formatPrice(cart.shipping) : min === null ? "Selon la zone" : `À partir de ${formatPrice(min)}`}</dd></div>
      <div className="flex items-baseline justify-between border-t border-noir/20 pt-4 text-lg font-medium"><dt>{cart.shippingPending || (cart.shipping === null && !final) ? "Total hors livraison" : "Total"}</dt><dd className="t3">{formatPrice(cart.total)}</dd></div>
    </dl>
  );
}
export function CartDrawer() {
  const { cart, open, error } = useCart(), ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} aria-label="Panier" className="tiroir fixed inset-y-0 left-auto right-0 h-dvh w-[min(30rem,100vw)] bg-blanc" onClose={() => openCart(false)} onClick={(e) => e.target === ref.current && openCart(false)}>
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-trait px-6 py-4"><h2 className="t3">Votre panier</h2><button onClick={() => openCart(false)} aria-label="Fermer le panier" className="-mr-3 grid size-12 place-items-center"><Icon name="close" className="size-6" /></button></div>
        {error && <p role="alert" className="bg-champagne px-6 py-3 text-sm">{error}</p>}
        {cart?.lines.length ? (
          <><div className="flex-1 overflow-y-auto px-6"><Lines cart={cart} /></div>
            <div className="space-y-5 border-t border-trait bg-ivoire px-6 py-6"><Totals cart={cart} /><div className="grid gap-3"><Link href="/commande" className="btn btn-noir">Commander</Link><Link href="/panier" className="py-2 text-center text-sm underline underline-offset-4">Voir le panier et ajouter un code</Link></div></div></>
        ) : <div className="grid flex-1 place-content-center gap-6 px-10 text-center"><p className="t3">Votre panier est vide</p><Link href="/collections" className="btn btn-noir">Découvrir les collections</Link></div>}
      </div>
    </dialog>
  );
}
