"use client";
import { useEffect, useRef, useState } from "react";
import { Icon, src } from "@/components/ui";
import { formatPrice } from "@/lib/pricing";
import type { Variant } from "@/lib/shop";
import { Qty } from "./cart-ui";
import { cartAction, openCart, useCart } from "./store";
import { track } from "./track";

export function AddToCart({ product, variants }: { product: { id: number; name: string; price: number; stock: number | null; available: boolean; image?: string | null }; variants: Variant[] }) {
  const { busy, error } = useCart(), [n, setN] = useState(1), [vid, setVid] = useState<number | null>(null), [ask, setAsk] = useState(false);
  useEffect(() => { track("view_product", { productId: product.id, value: product.price, name: product.name }); }, [product.id, product.price, product.name]);
  const v = variants.find((x) => x.id === vid), stock = variants.length ? (v ? v.stock : null) : product.stock, max = Math.min(stock ?? 50, 50);
  const types = [...new Set(variants.flatMap((x) => x.options.map((o) => o.typeId)))], grouped = types.length > 0 && variants.every((x) => x.options.length === types.length), pick = (id: number | null) => { setVid(id); if (id) setAsk(false); setN(1); };
  const add = async () => {
    if (variants.length && !v) return setAsk(true);
    if (await cartAction({ action: "add", id: product.id, variantId: vid, quantity: n })) { track("add_to_cart", { productId: product.id, value: product.price * n, name: product.name }); openCart(true); }
  };
  // Sur téléphone, le bouton suit la lecture dès que le bouton principal sort de l'écran.
  const main = useRef<HTMLButtonElement>(null), [gone, setGone] = useState(false);
  useEffect(() => { const el = main.current; if (!el) return; const o = new IntersectionObserver(([e]) => setGone(!e.isIntersecting && e.boundingClientRect.top < 0)); o.observe(el); return () => o.disconnect(); }, []);
  const quick = () => { if (variants.length && !v) { setAsk(true); main.current?.scrollIntoView({ block: "center", behavior: "smooth" }); } else add(); };
  if (!product.available) return <p className="cadre-s bg-ivoire px-6 py-5"><strong className="font-medium">Épuisé.</strong> Cet article n&apos;est plus en stock pour le moment. Écrivez-nous pour connaître la prochaine arrivée.</p>;
  return (
    <div className="space-y-6">
      {variants.length > 0 && (grouped ? <Options variants={variants} vid={vid} pick={pick} /> : <Flat variants={variants} vid={vid} pick={pick} />)}
      {variants.length > 0 && <p role="alert" className="!mt-3 text-sm text-alerte">{ask ? "Choisissez une option pour continuer." : ""}</p>}
      {v && v.price !== null && v.price !== product.price && <p className="text-lg font-medium tabular-nums">{formatPrice(v.price)}</p>}
      <div className="flex flex-wrap items-stretch gap-3"><Qty value={n} max={max} onChange={setN} label={product.name} /><button ref={main} className="btn btn-noir min-w-56 flex-1" onClick={add} disabled={busy}>{busy ? "Un instant…" : "Ajouter au panier"}</button></div>
      <p role="alert" className="text-sm text-alerte">{error ?? ""}</p>
      <p className="!mt-0 flex items-center gap-2.5 text-[.9375rem]"><span aria-hidden="true" className={`size-2 rounded-full ${stock !== null && stock > 0 && stock <= 3 ? "bg-or" : "bg-ok"}`} />{stock !== null && stock > 0 && stock <= 3 ? `Plus que ${stock} en stock.` : "En stock"}</p>
      <div data-barre="bas" aria-hidden={!gone} inert={!gone} className={`no-print fixed inset-x-0 bottom-0 z-20 flex items-center gap-3.5 border-t border-trait bg-blanc px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3 transition-transform duration-400 ease-luxe lg:hidden ${gone ? "" : "translate-y-full"}`}>{product.image && <span className="photo cadre-s size-12 flex-none"><img src={src(product.image, 320, true)} alt="" width={48} height={48} loading="lazy" /></span>}<span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-sm">{product.name}</span><span className="font-medium tabular-nums">{formatPrice(v?.price ?? product.price)}</span></span><button type="button" className="btn btn-noir !min-h-12 flex-none !px-5" disabled={busy} onClick={quick}>{variants.length && !v ? "Choisir" : "Ajouter"}</button></div>
    </div>
  );
}
const pill = "relative min-h-12 rounded-md border px-4 py-2.5 transition-colors has-checked:border-noir has-checked:bg-noir has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-or";
type Pick = { variants: Variant[]; vid: number | null; pick: (id: number | null) => void };
function Flat({ variants, vid, pick }: Pick) {
  const v = variants.find((x) => x.id === vid);
  return <fieldset><legend className="etiq">Option{v ? ` : ${v.name}` : ""}</legend><div className="flex flex-wrap gap-2.5">{variants.map((x) => { const out = x.stock === 0; return <label key={x.id} className={`${pill} ${out ? "border-trait text-pierre line-through" : "border-[#c8c3b9]"}`}><input type="radio" name="option" className="absolute opacity-0" disabled={out} checked={vid === x.id} onChange={() => pick(x.id)} />{x.name}{x.price !== null && x.price !== undefined && <span className="ml-2 text-sm opacity-80">{formatPrice(x.price)}</span>}</label>; })}</div></fieldset>;
}
/** Un choix par type d'option. Une combinaison absente ou épuisée ne peut pas être choisie. */
function Options({ variants, vid, pick }: Pick) {
  const [sel, setSel] = useState<Record<number, number>>({});
  const types = [...new Map(variants.flatMap((v) => v.options).map((o) => [o.typeId, o])).values()].map((o) => ({ id: o.typeId, name: o.type, display: o.display, values: [...new Map(variants.flatMap((v) => v.options).filter((x) => x.typeId === o.typeId).map((x) => [x.id, x])).values()] }));
  const match = (s: Record<number, number>) => variants.filter((v) => v.options.every((o) => !s[o.typeId] || s[o.typeId] === o.id));
  const choose = (t: number, id: number) => { const n = { ...sel, [t]: id }; setSel(n); const m = match(n); pick(types.every((x) => n[x.id]) ? m[0]?.id ?? null : null); };
  return <div className="space-y-5">{types.map((t) => { const cur = t.values.find((x) => x.id === sel[t.id]); return (
    <fieldset key={t.id}><legend className="etiq">{t.name}{cur ? ` : ${cur.name}` : ""}</legend><div className="flex flex-wrap gap-2.5">{t.values.map((o) => {
      const out = !match({ ...sel, [t.id]: o.id }).some((v) => v.stock !== 0), input = <input type="radio" name={`option-${t.id}`} aria-label={o.name} className="absolute opacity-0" disabled={out} checked={sel[t.id] === o.id} onChange={() => choose(t.id, o.id)} />;
      return t.display === "couleur" && o.color
        ? <label key={o.id} title={o.name} className={`relative grid size-12 place-items-center rounded-full border border-transparent transition-colors has-checked:border-noir has-focus-visible:outline-2 has-focus-visible:outline-or ${out ? "opacity-25" : ""}`}>{input}<span className="size-8 rounded-full ring-1 ring-noir/15" style={{ background: o.color }} /></label>
        : <label key={o.id} className={`${pill} ${out ? "border-trait text-pierre line-through" : "border-[#c8c3b9]"}`}>{input}{o.name}</label>; })}</div></fieldset>); })}{vid && <span className="sr-only" role="status">{variants.find((v) => v.id === vid)?.name}</span>}</div>;
}
export function Gallery({ images, name }: { images: { id: string; alt: string }[]; name: string }) {
  const [i, setI] = useState(0), zoom = useRef<HTMLDialogElement>(null), from = useRef<number | null>(null), cur = images[i];
  if (!cur) return <div className="photo cadre grid aspect-square place-items-center"><img src="/brand/mark.png" alt="" width={259} height={182} className="!h-auto !w-32 opacity-50" /></div>;
  const move = (d: number) => setI((i + d + images.length) % images.length);
  return (
    <div>
      <button className="loupe photo cadre relative block aspect-square w-full cursor-zoom-in" onClick={() => zoom.current?.showModal()} onMouseMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--x", `${((e.clientX - b.left) / b.width) * 100}%`); e.currentTarget.style.setProperty("--y", `${((e.clientY - b.top) / b.height) * 100}%`); }}
        onTouchStart={(e) => { from.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - (from.current ?? 0); if (images.length > 1 && Math.abs(d) > 45) { e.preventDefault(); move(d < 0 ? 1 : -1); } }} aria-label={`Agrandir la photographie de ${name}`}>
        <img key={cur.id} src={src(cur.id, 1080, true)} srcSet={[640, 1080, 1600].map((w) => `${src(cur.id, w, true)} ${w}w`).join(", ")} sizes="(min-width: 1024px) 52vw, 100vw" alt={cur.alt || name} width={1080} height={1080} fetchPriority="high" />
        <span className="pointer-events-none absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-white/90"><Icon name="search" /></span>{images.length > 1 && <span className="absolute bottom-4 left-4 rounded-full bg-white/90 px-3 py-1 text-sm tabular-nums">{i + 1} / {images.length}</span>}
      </button>
      {images.length > 1 && <ul className="mt-4 flex flex-wrap gap-3">{images.map((m, k) => <li key={m.id}><button onClick={() => setI(k)} aria-label={`Photographie ${k + 1}`} aria-current={k === i} className="photo cadre-s block size-20 opacity-60 aria-[current=true]:opacity-100 aria-[current=true]:ring-1 aria-[current=true]:ring-noir sm:size-24"><img src={src(m.id, 320, true)} alt="" width={96} height={96} loading="lazy" /></button></li>)}</ul>}
      <dialog ref={zoom} aria-label={`Photographie de ${name}`} className="fixed inset-0 h-dvh w-screen bg-blanc" onKeyDown={(e) => { if (images.length > 1 && e.key === "ArrowRight") move(1); if (images.length > 1 && e.key === "ArrowLeft") move(-1); }}>
        <div className="h-full w-full overflow-auto"><img src={src(cur.id, 1600)} loading="lazy" alt={cur.alt || name} className="m-auto h-full w-full object-contain" /></div>
        <button className="fixed right-4 top-4 grid size-12 place-items-center rounded-full bg-ivoire" onClick={() => zoom.current?.close()} aria-label="Fermer"><Icon name="close" className="size-6" /></button>
        {images.length > 1 && <div className="fixed inset-x-0 bottom-6 flex justify-center gap-3"><button className="grid size-12 place-items-center rounded-full bg-ivoire" onClick={() => move(-1)} aria-label="Précédente"><Icon name="left" /></button><button className="grid size-12 place-items-center rounded-full bg-ivoire" onClick={() => move(1)} aria-label="Suivante"><Icon name="chevron" /></button></div>}
      </dialog>
    </div>
  );
}
