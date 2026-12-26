"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui";
import { formatPrice, matchZones, plain, type Zone } from "@/lib/pricing";
import { submitOrder, type CheckoutResult } from "@/app/(shop)/commande/actions";
import { Lines, PromoCode, Totals, Undo, Vide } from "./cart-ui";
import type { Brouillon } from "@/lib/cart";
import { garder, refreshCart, useCart } from "./store";
import { track, visitId } from "./track";

const Load = () => <div className="wrap py-14 md:py-20" role="status"><div className="h-12 w-64 animate-pulse rounded bg-champagne/60" /><div className="mt-10 grid gap-12 lg:grid-cols-[1.5fr_1fr] lg:gap-20"><div className="space-y-7">{[0, 1].map((i) => <div key={i} className="grid grid-cols-[6.5rem_1fr] gap-5 sm:grid-cols-[10.5rem_1fr]"><div className="cadre-s aspect-square animate-pulse bg-champagne/45" /><div className="space-y-3 pt-2"><div className="h-4 w-1/2 animate-pulse rounded bg-champagne/60" /><div className="h-4 w-1/4 animate-pulse rounded bg-champagne/45" /></div></div>)}</div><div className="cadre-s h-72 animate-pulse bg-champagne/40" /></div><span className="sr-only">Chargement du panier</span></div>;
const Empty = () => <div className="wrap grid min-h-[62vh] place-content-center gap-8 py-20"><Undo className="mx-auto w-full max-w-md" /><Vide h="h1" /></div>;

export function CartPage({ facts }: { facts: string[] }) {
  const { cart, error, sync } = useCart(), main = useRef<HTMLDivElement>(null), [vu, setVu] = useState(true), full = !!cart?.lines.length;
  // Sur téléphone, le total et le bouton restent sous le pouce tant que ceux du récapitulatif sont hors de l'écran.
  useEffect(() => { const el = main.current; if (!el) return; const o = new IntersectionObserver(([e]) => setVu(e.isIntersecting)); o.observe(el); return () => o.disconnect(); }, [full]);
  if (!cart) return <Load />; if (!full) return <Empty />;
  const stop = cart.lines.some((l) => !l.available), go = stop ? <p role="status" className="rounded-md bg-white/10 px-4 py-3 text-[.9375rem]">Ajustez les articles signalés pour continuer.</p> : <Link href="/commande" className="btn btn-noir w-full">Passer la commande</Link>;
  return (
    <div className="wrap pb-20 pt-10 md:pb-28 md:pt-16">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b border-noir pb-6 md:pb-8"><h1 className="t1">Votre panier</h1><Link href="/collections" className="mb-1 inline-flex min-h-11 items-center max-sm:hidden"><span className="lien">Continuer mes achats</span></Link></div>
      {error && <p role="alert" className="mt-5 rounded-md bg-champagne px-5 py-3">{error}</p>}<Undo className="[&>p]:mt-5" />
      <div className="grid gap-10 pt-1 lg:grid-cols-[1.55fr_1fr] lg:gap-20"><div><Lines cart={cart} /><Link href="/collections" className="inline-flex min-h-11 items-center border-trait sm:hidden"><span className="lien">Continuer mes achats</span></Link></div>
        <aside aria-label="Récapitulatif" className="sombre cadre h-fit bg-noir p-5 text-ivoire xs:p-6 sm:p-9 lg:sticky lg:top-28 lg:mt-7"><h2 className="t3 text-or-clair">Récapitulatif</h2>
          <div className="mt-6"><Totals cart={cart} /></div><div className="my-6 border-y border-ivoire/18 py-3"><PromoCode cart={cart} /></div><div ref={main}>{go}</div>
          {facts.length > 0 && <ul className="mt-6 space-y-2.5 text-[.9375rem] text-ivoire/80">{facts.map((f) => <li key={f} className="flex gap-3"><Icon name="check" className="mt-1 size-4 flex-none text-or-clair" />{f}</li>)}</ul>}</aside></div>
      <div data-barre="bas" aria-hidden={vu || stop} inert={vu || stop} className={`no-print fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 border-t border-or/50 bg-blanc px-5 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3 transition-transform duration-300 ease-luxe lg:hidden ${vu || stop ? "translate-y-full" : ""}`}><span className="leading-tight"><span className="block text-sm text-pierre">Total hors livraison</span><span className={`font-display text-xl tabular-nums transition-opacity ${sync ? "opacity-55" : ""}`}>{formatPrice(cart.total)}</span></span><Link href="/commande" className="btn btn-noir !px-6">Commander</Link></div>
    </div>
  );
}
type M = { id: string; label: string; hint: string };
const PEU = 6;
/** Toutes les zones actives du gestionnaire, visibles d'emblée. La recherche n'apparaît que si la liste est longue, et reste facultative. */
function Zones({ zones, zone, near, pick, err }: { zones: Zone[]; zone: number | null; near: number[]; pick: (id: number) => void; err?: string }) {
  const [q, setQ] = useState(""), w = plain(q).trim(), long = zones.length > PEU;
  const list = (w ? zones.filter((z) => [z.name, ...z.areas].some((x) => plain(x).includes(w))) : [...zones].sort((a, b) => (long ? Number(near.includes(b.id)) - Number(near.includes(a.id)) : 0)));
  return (
    <fieldset className="mt-8"><legend className="etiq !text-base">Livraison</legend>
      {long && <div className="relative mb-3"><Icon name="search" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-pierre" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} aria-label="Rechercher une zone de livraison (facultatif)" placeholder="Rechercher un quartier ou une ville (facultatif)" autoComplete="off" className="champ !pl-12" /></div>}
      <div role="radiogroup" aria-label="Livraison" aria-describedby="zone-e" className={`grid gap-2.5 ${long ? "max-h-[27rem] overflow-y-auto overscroll-contain p-0.5" : ""}`}>{list.map((z) => (
        <label key={z.id} className="grid min-h-[4.25rem] grid-cols-[auto_1fr_auto] items-center gap-x-4 rounded-md border border-[#c8c3b9] bg-white px-4 py-3 transition-colors hover:border-noir has-checked:border-noir has-checked:ring-1 has-checked:ring-noir has-focus-visible:outline-2 has-focus-visible:outline-or"><input type="radio" name="zone" className="size-5 accent-noir" checked={zone === z.id} aria-invalid={!!err && !zone} onChange={() => pick(z.id)} />
          <span className="min-w-0"><span className="font-medium">{z.name}</span>{near.includes(z.id) && <span className="ml-2.5 text-sm text-or-fonce">votre adresse</span>}{(z.areas.length > 0 || z.delay) && <span className="block text-sm text-pierre">{[z.areas.join(", "), z.delay].filter(Boolean).join(" · ")}</span>}{z.onCall && <span className="block text-sm text-pierre">Nous convenons des frais avec vous par téléphone, avant l&apos;envoi.</span>}</span>
          <span className="text-right font-medium tabular-nums">{z.onCall ? <span className="text-sm">À convenir</span> : z.fee ? formatPrice(z.fee) : "Offerte"}{!z.onCall && z.freeFrom && z.fee ? <span className="block text-sm font-normal text-pierre">offerte dès {formatPrice(z.freeFrom)}</span> : null}</span></label>))}
        {!list.length && <p className="rounded-md bg-ivoire px-4 py-4 text-[.9375rem]">Aucune zone ne porte ce nom. <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => setQ("")}>Voir toutes les livraisons</button></p>}</div>
      <p id="zone-e" className="mt-1.5 text-sm text-alerte">{zone ? "" : err ?? ""}</p>
    </fieldset>
  );
}
/** Commande en une page : nom, téléphone, adresse, livraison, commentaire facultatif. Rien d'autre n'est demandé. */
export function Checkout({ methods, whatsapp, phone, brouillon }: { brouillon: Brouillon | null; methods: M[]; whatsapp: string; phone: string }) {
  const { cart, busy, sync } = useCart(), router = useRouter(), [res, setRes] = useState<CheckoutResult>({}), [sending, setSending] = useState(false), form = useRef<HTMLFormElement>(null), started = useRef(false);
  const [zone, setZone] = useState<number | null>(brouillon?.zone ?? null), [address, setAddress] = useState(brouillon?.address ?? ""), chosen = useRef(!!brouillon?.zone), [garde, setGarde] = useState(!!brouillon && !!(brouillon.name || brouillon.phone || brouillon.address || brouillon.comment));
  const attente = useRef<ReturnType<typeof setTimeout>>(undefined), zoneVue = useRef(zone), dernier = useRef<Brouillon | null>(null), clos = useRef(false);
  /** Chaque champ rempli est gardé avec le panier, même si les autres sont encore vides. */
  const lire = () => { const f = form.current; if (!f) return; const x = new FormData(f), v = (k: string) => String(x.get(k) ?? ""); dernier.current = { name: v("name"), phone: v("phone"), address: v("address"), comment: v("comment"), zone: zoneVue.current }; };
  const noter = () => { clearTimeout(attente.current); attente.current = undefined; const d = dernier.current; if (!d || clos.current) return; void garder(d); setGarde(!!(d.name + d.phone + d.address + d.comment).trim()); };
  const plusTard = () => { lire(); clearTimeout(attente.current); attente.current = setTimeout(noter, 600); };
  useEffect(() => { const part = () => { if (attente.current) noter(); }, cache = () => { if (document.hidden) part(); }; addEventListener("pagehide", part); document.addEventListener("visibilitychange", cache); return () => { part(); removeEventListener("pagehide", part); document.removeEventListener("visibilitychange", cache); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const effacer = () => { const f = form.current!; for (const k of ["name", "phone", "comment"]) (f.elements.namedItem(k) as HTMLInputElement).value = ""; setAddress(""); chosen.current = false; setZone(null); zoneVue.current = null; dernier.current = { name: "", phone: "", address: "", comment: "", zone: null }; noter(); setGarde(false); refreshCart(null); };
  useEffect(() => { if (cart?.lines.length && !started.current) { started.current = true; track("begin_checkout", { value: cart.total }); lire(); noter(); if (zone) refreshCart(zone); } }, [cart]);
  const zones = cart?.zones, near = zones && address.trim().length >= 3 ? matchZones(address, zones).map((z) => z.id) : [], auto = zones?.length === 1 ? zones[0].id : near.length === 1 ? near[0] : null, known = !zone || !zones || zones.some((z) => z.id === zone);
  const pick = (id: number | null) => { setZone(id); zoneVue.current = id; refreshCart(id); plusTard(); };
  // Une zone unique, ou la seule qui corresponde à l'adresse, est proposée d'office. Dès que le client choisit lui-même, son choix ne bouge plus.
  useEffect(() => {
    if (!zones) return; if (!known) { chosen.current = false; pick(null); return; }
    if (chosen.current || zone === auto) return; const t = setTimeout(() => pick(auto), 350); return () => clearTimeout(t);
  }, [auto, zone, known, !zones]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!cart) return <Load />; if (!cart.lines.length && !sending) return <Empty />;
  const err = res.fields ?? {};
  const F = ({ name, label, hint, ...p }: { name: string; label: ReactNode; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
    <div><label htmlFor={name} className="etiq !text-base">{label}</label><input {...p} id={name} name={name} className="champ !min-h-14 !text-[1.0625rem]" aria-invalid={!!err[name]} aria-describedby={`${name}-e`} /><p id={`${name}-e`} className={`mt-1.5 text-sm ${err[name] ? "text-alerte" : "text-pierre"}`}>{err[name] ?? hint ?? ""}</p></div>
  );
  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); clearTimeout(attente.current); attente.current = undefined; clos.current = true; setSending(true);
    const r = await submitOrder({ ...Object.fromEntries(new FormData(e.currentTarget)), zoneId: zone, total: cart.total, visit: visitId() }).catch((): CheckoutResult => ({ error: "Connexion interrompue. Vérifiez votre réseau, puis réessayez." }));
    if (r.redirect) { location.href = r.redirect; return; }
    if (r.token) { router.push(`/commande/${r.token}`); await refreshCart(null); return; }
    clos.current = false; setRes(r); setSending(false); refreshCart(zone);
    requestAnimationFrame(() => (form.current?.querySelector<HTMLElement>("[aria-invalid=true]") ?? document.getElementById("checkout-error"))?.focus());
  };
  return (
    <form ref={form} onSubmit={send} onInput={plusTard} noValidate className="wrap grid gap-12 py-10 md:py-16 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
      <div><h1 className="t2">Votre commande</h1><p className="mt-3 max-w-xl text-[.9375rem] text-pierre">Ce que vous écrivez ici est gardé avec votre panier, pour que notre équipe puisse vous aider à finaliser.{garde && <> <button type="button" onClick={effacer} className="underline underline-offset-4 hover:text-noir">Effacer mes informations</button></>}</p>
        <div className="mt-8 space-y-5">
          {F({ name: "name", label: "Nom et prénom", autoComplete: "name", autoCapitalize: "words", defaultValue: brouillon?.name })}
          {F({ name: "phone", label: "Numéro de téléphone", type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "77 123 45 67", hint: "Nous vous appelons pour confirmer.", defaultValue: brouillon?.phone })}
          {F({ name: "address", label: "Adresse de livraison", autoComplete: "street-address", placeholder: "Quartier, rue ou repère, ville", value: address, onChange: (e) => setAddress(e.target.value) })}
        </div>
        {cart.zones.length ? <Zones zones={cart.zones} zone={zone} near={near} err={err.zone} pick={(id) => { chosen.current = true; pick(id); }} /> : <p className="cadre-s mt-8 bg-champagne px-6 py-5">Les livraisons ne sont pas encore ouvertes en ligne. Pour commander dès maintenant, {whatsapp ? <a className="underline underline-offset-4" href={`https://wa.me/${whatsapp}`}>écrivez-nous sur WhatsApp</a> : `appelez-nous au ${phone}`}.</p>}
        <div className="mt-7"><label htmlFor="comment" className="etiq !text-base">Commentaire supplémentaire <span className="font-normal text-pierre">(facultatif)</span></label><textarea id="comment" name="comment" rows={3} maxLength={500} autoComplete="off" defaultValue={brouillon?.comment} placeholder="Une précision sur votre commande ou votre livraison" className="champ block !text-[1.0625rem]" /></div>
        {methods.length > 1 ? <fieldset className="mt-7"><legend className="etiq !text-base">Paiement</legend><div className="grid gap-2.5">{methods.map((m, i) => <label key={m.id} className="flex min-h-16 items-center gap-4 rounded-md border border-[#c8c3b9] bg-white px-4 py-3 has-checked:border-noir has-checked:ring-1 has-checked:ring-noir"><input type="radio" name="payment" value={m.id} defaultChecked={i === 0} className="size-5 accent-noir" /><span><span className="font-medium">{m.label}</span><span className="block text-sm text-pierre">{m.hint}</span></span></label>)}</div></fieldset> : <input type="hidden" name="payment" value={methods[0]?.id ?? ""} />}
      </div>
      <aside aria-label="Récapitulatif" className="cadre-s h-fit space-y-6 border-t-2 border-or bg-ivoire p-6 md:p-9 lg:sticky lg:top-28"><h2 className="t3">Récapitulatif</h2><Undo /><div className="!mt-1"><Lines cart={cart} serre /></div>
        <Promo cart={cart} /><Totals cart={cart} final={cart.shipping !== null} />
        {methods.length === 1 && <p className="flex items-center gap-3 border-t border-noir/15 pt-5"><Icon name="check" className="size-5 flex-none text-ok" /><span><span className="font-medium">{methods[0].label}</span><span className="block text-sm text-pierre">{methods[0].hint}</span></span></p>}
        <p id="checkout-error" tabIndex={-1} role="alert" className={res.error ? "rounded-md bg-champagne px-4 py-3" : "!mt-0"}>{res.error ?? ""}</p>
        <button className="btn btn-noir w-full" disabled={sending || busy || sync || !cart.zones.length || !methods.length}>{sending ? "Enregistrement…" : "Confirmer la commande"}</button></aside>
    </form>
  );
}
function Promo({ cart }: { cart: NonNullable<ReturnType<typeof useCart>["cart"]> }) {
  // Pas de formulaire imbriqué : le code se saisit dans le panier.
  return cart.code ? <p className="text-sm">{cart.codeError ? <span className="text-alerte">{cart.code} : {cart.codeError}</span> : <>Code {cart.code}</>} <Link href="/panier" className="ml-2 underline underline-offset-4">Modifier</Link></p> : <Link href="/panier" className="inline-block text-sm underline underline-offset-4">Ajouter un code promotionnel</Link>;
}
