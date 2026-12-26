"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui";
import { formatPrice, matchZones } from "@/lib/pricing";
import { submitOrder, type CheckoutResult } from "@/app/(shop)/commande/actions";
import { Lines, PromoCode, Totals } from "./cart-ui";
import { refreshCart, useCart } from "./store";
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
/** Commande en une page : nom, téléphone, adresse, livraison, moment facultatif. Rien d'autre n'est demandé. */
export function Checkout({ methods, whatsapp, phone }: { methods: M[]; whatsapp: string; phone: string }) {
  const { cart, busy } = useCart(), router = useRouter(), [res, setRes] = useState<CheckoutResult>({}), [sending, setSending] = useState(false), form = useRef<HTMLFormElement>(null), started = useRef(false);
  const [zone, setZone] = useState<number | null>(null), [address, setAddress] = useState(""), [all, setAll] = useState(false), chosen = useRef(false);
  useEffect(() => { if (cart?.lines.length && !started.current) { started.current = true; track("begin_checkout", { value: cart.total }); } }, [cart]);
  const zones = cart?.zones, ready = address.trim().length >= 3, near = zones && ready ? matchZones(address, zones) : [], shown = !zones ? [] : all || !near.length ? zones : near, only = shown.length === 1 ? shown[0].id : null, ids = shown.map((z) => z.id).join();
  const pick = (id: number | null) => { setZone(id); refreshCart(id); };
  // Une seule livraison possible pour cette adresse : elle est choisie d'office. Un choix devenu impossible est retiré.
  useEffect(() => {
    if (!ready || !zones) return;
    const t = setTimeout(() => { if (only !== null && zone !== only) pick(only); else if (zone !== null && !ids.split(",").includes(String(zone))) { chosen.current = false; pick(null); } else if (zone !== null && only === null && !chosen.current && !all) pick(null); }, 450);
    return () => clearTimeout(t);
  }, [ready, only, ids, zone, all]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!cart) return <Load />; if (!cart.lines.length && !sending) return <Empty />;
  const err = res.fields ?? {};
  const F = ({ name, label, hint, ...p }: { name: string; label: ReactNode; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
    <div><label htmlFor={name} className="etiq !text-base">{label}</label><input {...p} id={name} name={name} className="champ !min-h-14 !text-[1.0625rem]" aria-invalid={!!err[name]} aria-describedby={`${name}-e`} /><p id={`${name}-e`} className={`mt-1.5 text-sm ${err[name] ? "text-alerte" : "text-pierre"}`}>{err[name] ?? hint ?? ""}</p></div>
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
    <form ref={form} onSubmit={send} noValidate className="wrap grid gap-12 py-10 md:py-16 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
      <div><h1 className="t2">Votre commande</h1>
        <div className="mt-9 space-y-5">
          {F({ name: "name", label: "Nom et prénom", autoComplete: "name", autoCapitalize: "words" })}
          {F({ name: "phone", label: "Numéro de téléphone", type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "77 123 45 67", hint: "Nous vous appelons pour confirmer." })}
          {F({ name: "address", label: "Adresse de livraison", autoComplete: "street-address", placeholder: "Quartier, rue ou repère, ville", value: address, onChange: (e) => setAddress(e.target.value) })}
        </div>
        {!cart.zones.length ? <p className="cadre-s mt-6 bg-champagne px-6 py-5">Les livraisons ne sont pas encore ouvertes en ligne. Pour commander dès maintenant, {whatsapp ? <a className="underline underline-offset-4" href={`https://wa.me/${whatsapp}`}>écrivez-nous sur WhatsApp</a> : `appelez-nous au ${phone}`}.</p> : ready && (
          <fieldset className="mt-7 [animation:entree_.45s_var(--ease-luxe)_both]"><legend className="etiq !text-base">Livraison</legend>
            <div role="radiogroup" aria-label="Livraison" aria-describedby="zone-e" className="grid gap-2.5">{shown.map((z) => (
              <label key={z.id} className="flex min-h-16 items-center gap-4 rounded-md border border-[#c8c3b9] bg-white px-4 py-3 transition-colors has-checked:border-noir has-checked:ring-1 has-checked:ring-noir has-focus-visible:outline-2 has-focus-visible:outline-or"><input type="radio" name="zone" className="size-5 flex-none accent-noir" checked={zone === z.id} aria-invalid={!!err.zone && !zone} onChange={() => { chosen.current = true; pick(z.id); }} />
                <span className="flex-1"><span className="font-medium">{z.name}</span>{(z.areas.length > 0 || z.delay) && <span className="block text-sm text-pierre">{[z.areas.join(", "), z.delay].filter(Boolean).join(" · ")}</span>}</span>
                <span className="text-right tabular-nums">{z.onCall ? <span className="text-sm">Frais confirmés<br />par téléphone</span> : z.fee ? formatPrice(z.fee) : "Offerte"}{z.freeFrom && z.fee ? <span className="block text-sm text-pierre">offerte dès {formatPrice(z.freeFrom)}</span> : null}</span></label>))}</div>
            <p id="zone-e" className="mt-1.5 text-sm text-alerte">{zone ? "" : err.zone ?? ""}</p>
            {!all && near.length > 0 && near.length < cart.zones.length && <button type="button" onClick={() => setAll(true)} className="mt-1 text-sm underline underline-offset-4">Voir les autres livraisons</button>}
          </fieldset>)}
        <div className="mt-7 max-w-md">{F({ name: "deliveryTime", label: <>Heure souhaitée <span className="font-normal text-pierre">(facultatif)</span></>, maxLength: 80, autoComplete: "off", placeholder: "Après 17 h, samedi matin…" })}</div>
        {methods.length > 1 ? <fieldset className="mt-7"><legend className="etiq !text-base">Paiement</legend><div className="grid gap-2.5">{methods.map((m, i) => <label key={m.id} className="flex min-h-16 items-center gap-4 rounded-md border border-[#c8c3b9] bg-white px-4 py-3 has-checked:border-noir has-checked:ring-1 has-checked:ring-noir"><input type="radio" name="payment" value={m.id} defaultChecked={i === 0} className="size-5 accent-noir" /><span><span className="font-medium">{m.label}</span><span className="block text-sm text-pierre">{m.hint}</span></span></label>)}</div></fieldset> : <input type="hidden" name="payment" value={methods[0]?.id ?? ""} />}
      </div>
      <aside aria-label="Récapitulatif" className="cadre-s h-fit space-y-6 bg-ivoire p-6 md:p-9 lg:sticky lg:top-28"><h2 className="t3">Récapitulatif</h2><Lines cart={cart} />
        <Promo cart={cart} /><Totals cart={cart} final={cart.shipping !== null} />
        {methods.length === 1 && <p className="flex items-center gap-3 border-t border-noir/15 pt-5"><Icon name="check" className="size-5 flex-none text-ok" /><span><span className="font-medium">{methods[0].label}</span><span className="block text-sm text-pierre">{methods[0].hint}</span></span></p>}
        <p id="checkout-error" tabIndex={-1} role="alert" className={res.error ? "rounded-md bg-champagne px-4 py-3" : ""}>{res.error ?? ""}</p>
        <button className="btn btn-noir w-full" disabled={sending || busy || !cart.zones.length || !methods.length}>{sending ? "Enregistrement…" : "Confirmer la commande"}</button>
        <p className="text-sm text-pierre">En confirmant, vous acceptez nos <Link href="/infos/conditions" className="underline underline-offset-4">conditions de vente</Link>.</p></aside>
    </form>
  );
}
function Promo({ cart }: { cart: NonNullable<ReturnType<typeof useCart>["cart"]> }) {
  // Pas de formulaire imbriqué : le code se saisit dans le panier.
  return cart.code ? <p className="text-sm">{cart.codeError ? <span className="text-alerte">{cart.code} : {cart.codeError}</span> : <>Code {cart.code}</>} <Link href="/panier" className="ml-2 underline underline-offset-4">Modifier</Link></p> : <Link href="/panier" className="inline-block text-sm underline underline-offset-4">Ajouter un code promotionnel</Link>;
}
