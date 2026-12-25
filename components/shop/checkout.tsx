"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/pricing";
import { submitOrder, type CheckoutResult } from "@/app/(shop)/commande/actions";
import { Lines, PromoCode, Totals } from "./cart-ui";
import { cartAction, refreshCart, useCart } from "./store";
import { track, visitId } from "./track";

const Load = () => <div className="wrap py-24" role="status"><div className="h-10 w-64 animate-pulse rounded bg-champagne/60" /><div className="mt-10 h-40 animate-pulse rounded bg-champagne/40" /><span className="sr-only">Chargement du panier</span></div>;
const Empty = () => <div className="wrap grid min-h-[60vh] place-content-center gap-8 py-20 text-center"><h1 className="t2">Votre panier est vide</h1><Link href="/collections" className="btn btn-noir mx-auto">Découvrir les collections</Link></div>;

export function CartPage() {
  const { cart, error } = useCart();
  if (!cart) return <Load />; if (!cart.lines.length) return <Empty />;
  return (
    <div className="wrap py-12 md:py-20"><h1 className="t1">Votre panier</h1>{error && <p role="alert" className="mt-6 rounded-md bg-champagne px-5 py-3">{error}</p>}
      <div className="mt-10 grid gap-12 lg:grid-cols-[1.5fr_1fr] lg:gap-20"><Lines cart={cart} />
        <aside aria-label="Récapitulatif" className="cadre-s h-fit space-y-7 bg-ivoire p-7 md:p-9 lg:sticky lg:top-28"><PromoCode cart={cart} /><Totals cart={cart} /><Link href="/commande" className="btn btn-noir w-full">Commander</Link></aside></div>
    </div>
  );
}
type M = { id: string; label: string; hint: string };
export function Checkout({ methods, whatsapp, phone }: { methods: M[]; whatsapp: string; phone: string }) {
  const { cart, busy } = useCart(), router = useRouter(), [res, setRes] = useState<CheckoutResult>({}), [sending, setSending] = useState(false), form = useRef<HTMLFormElement>(null), started = useRef(false);
  const [zone, setZone] = useState<number | null>(null);
  useEffect(() => { if (cart?.lines.length && !started.current) { started.current = true; track("begin_checkout", { value: cart.total }); } }, [cart]);
  if (!cart) return <Load />; if (!cart.lines.length && !sending) return <Empty />;
  const contact = () => { const f = new FormData(form.current!); cartAction({ action: "contact", phone: f.get("phone"), name: f.get("name"), consent: f.get("consent") === "on" }); };
  const err = res.fields ?? {};
  const F = ({ name, label, ...p }: { name: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
    <div className={p.className}><label htmlFor={name} className="etiq">{label}</label><input {...p} id={name} name={name} className="champ" aria-invalid={!!err[name]} aria-describedby={`${name}-e`} /><p id={`${name}-e`} className="mt-1 text-sm text-alerte">{err[name] ?? ""}</p></div>
  );
  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setSending(true);
    const r = await submitOrder({ ...Object.fromEntries(new FormData(e.currentTarget)), zoneId: zone, total: cart.total, visit: visitId() }).catch((): CheckoutResult => ({ error: "Connexion interrompue. Vérifiez votre réseau, puis réessayez." }));
    if (r.redirect) { location.href = r.redirect; return; }
    if (r.token) { router.push(`/commande/${r.token}`); await refreshCart(null); return; }
    setRes(r); setSending(false); refreshCart(zone);
    requestAnimationFrame(() => (form.current?.querySelector<HTMLElement>("[aria-invalid=true]") ?? document.getElementById("checkout-error"))?.focus());
  };
  return (
    <form ref={form} onSubmit={send} noValidate className="wrap grid gap-12 py-12 md:py-20 lg:grid-cols-[1.35fr_1fr] lg:gap-20">
      <div><h1 className="t1">Commander</h1>
        <fieldset className="mt-12"><legend className="t3 mb-6">Vos coordonnées</legend><div className="grid gap-x-5 gap-y-3 sm:grid-cols-2">{F({ name: "name", label: "Prénom et nom", autoComplete: "name" })}{F({ name: "phone", label: "Téléphone", type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "77 123 45 67" })}</div>
          <label className="mt-2 flex items-start gap-3 text-sm"><input type="checkbox" name="consent" className="mt-0.5 size-5 flex-none accent-noir" onChange={contact} />Si je ne termine pas ma commande, vous pouvez me recontacter au sujet de ce panier.</label></fieldset>
        <fieldset className="mt-12"><legend className="t3 mb-6">Livraison</legend>
          {cart.zones.length ? (
            <><div role="radiogroup" aria-label="Zone de livraison" aria-describedby="zone-e" className="mb-2 grid gap-3">{cart.zones.map((z) => (
              <label key={z.id} className="flex items-center gap-4 rounded-md border border-[#c9bfae] bg-white px-4 py-3.5 has-checked:border-noir has-checked:ring-1 has-checked:ring-noir has-focus-visible:outline-2 has-focus-visible:outline-or"><input type="radio" name="zone" className="size-5 flex-none accent-noir" checked={zone === z.id} aria-invalid={!!err.zone && !zone} onChange={() => { setZone(z.id); refreshCart(z.id); }} />
                <span className="flex-1"><span className="font-medium">{z.name}</span>{(z.areas.length > 0 || z.delay) && <span className="block text-sm text-pierre">{[z.areas.join(", "), z.delay].filter(Boolean).join(" · ")}</span>}</span>
                <span className="text-right tabular-nums">{z.onCall ? <span className="text-sm">Frais confirmés<br />par téléphone</span> : z.fee ? formatPrice(z.fee) : "Offerte"}{z.freeFrom && z.fee ? <span className="block text-sm text-pierre">offerte dès {formatPrice(z.freeFrom)}</span> : null}</span></label>))}</div><p id="zone-e" className="mb-3 text-sm text-alerte">{zone ? "" : err.zone ?? ""}</p></>
          ) : <p className="cadre-s mb-6 bg-champagne px-6 py-5">Les zones de livraison ne sont pas encore ouvertes en ligne. Pour commander dès maintenant, {whatsapp ? <a className="underline underline-offset-4" href={`https://wa.me/${whatsapp}`}>écrivez-nous sur WhatsApp</a> : `appelez-nous au ${phone}`}.</p>}
          <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2">{F({ name: "address", label: "Adresse", autoComplete: "street-address", className: "sm:col-span-2" })}{F({ name: "district", label: "Quartier", autoComplete: "address-level3" })}{F({ name: "city", label: "Ville", autoComplete: "address-level2" })}
            <div className="sm:col-span-2"><label htmlFor="instructions" className="etiq">Instructions pour le livreur (facultatif)</label><textarea id="instructions" name="instructions" rows={3} maxLength={500} className="champ" /></div></div></fieldset>
        <fieldset className="mt-12"><legend className="t3 mb-6">Paiement</legend><div className="grid gap-3">{methods.map((m, i) => <label key={m.id} className="flex items-center gap-4 rounded-md border border-[#c9bfae] bg-white px-4 py-3.5 has-checked:border-noir has-checked:ring-1 has-checked:ring-noir"><input type="radio" name="payment" value={m.id} defaultChecked={i === 0} className="size-5 accent-noir" /><span><span className="font-medium">{m.label}</span><span className="block text-sm text-pierre">{m.hint}</span></span></label>)}</div></fieldset>
      </div>
      <aside aria-label="Récapitulatif" className="cadre-s h-fit space-y-6 bg-ivoire p-6 md:p-9 lg:sticky lg:top-28"><h2 className="t3">Récapitulatif</h2><Lines cart={cart} />
        <Promo cart={cart} /><Totals cart={cart} final={cart.shipping !== null} />
        <p id="checkout-error" tabIndex={-1} role="alert" className={res.error ? "rounded-md bg-champagne px-4 py-3" : ""}>{res.error ?? ""}</p>
        <button className="btn btn-noir w-full" disabled={sending || busy || !cart.zones.length || !methods.length}>{sending ? "Enregistrement…" : "Valider la commande"}</button>
        <p className="text-sm text-pierre">En validant, vous acceptez nos <Link href="/infos/conditions" className="underline underline-offset-4">conditions de vente</Link>.</p></aside>
    </form>
  );
}
function Promo({ cart }: { cart: NonNullable<ReturnType<typeof useCart>["cart"]> }) {
  // Pas de formulaire imbriqué : le code se saisit dans le panier.
  return cart.code ? <p className="text-sm">{cart.codeError ? <span className="text-alerte">{cart.code} : {cart.codeError}</span> : <>Code {cart.code}</>} <Link href="/panier" className="ml-2 underline underline-offset-4">Modifier</Link></p> : <Link href="/panier" className="inline-block text-sm underline underline-offset-4">Ajouter un code promotionnel</Link>;
}
