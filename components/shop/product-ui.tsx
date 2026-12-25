"use client";
import { useEffect, useRef, useState } from "react";
import { Icon, src } from "@/components/ui";
import { formatPrice } from "@/lib/pricing";
import type { Variant } from "@/lib/shop";
import { Qty } from "./cart-ui";
import { cartAction, openCart, useCart } from "./store";
import { track } from "./track";

export function AddToCart({ product, variants }: { product: { id: number; name: string; price: number; stock: number | null; available: boolean }; variants: Variant[] }) {
  const { busy, error } = useCart(), [n, setN] = useState(1), [vid, setVid] = useState<number | null>(null), [ask, setAsk] = useState(false);
  useEffect(() => { track("view_product", { productId: product.id, value: product.price, name: product.name }); }, [product.id, product.price, product.name]);
  const v = variants.find((x) => x.id === vid), stock = variants.length ? (v ? v.stock : null) : product.stock, max = Math.min(stock ?? 50, 50);
  const add = async () => {
    if (variants.length && !v) return setAsk(true);
    if (await cartAction({ action: "add", id: product.id, variantId: vid, quantity: n })) { track("add_to_cart", { productId: product.id, value: product.price * n, name: product.name }); openCart(true); }
  };
  if (!product.available) return <p className="cadre-s bg-ivoire px-6 py-5"><strong className="font-medium">Épuisé.</strong> Cet article n&apos;est plus en stock pour le moment. Écrivez-nous pour connaître la prochaine arrivée.</p>;
  return (
    <div className="space-y-6">
      {variants.length > 0 && (
        <fieldset aria-describedby="opt-err"><legend className="etiq">Option{v ? ` : ${v.name}` : ""}</legend>
          <div className="flex flex-wrap gap-2.5">
            {variants.map((x) => { const out = x.stock === 0; return (
              <label key={x.id} className={`relative min-h-12 rounded-md border px-4 py-2.5 has-checked:border-noir has-checked:bg-noir has-checked:text-ivoire has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-or ${out ? "border-trait text-pierre line-through" : "border-[#c8c3b9]"}`}>
                <input type="radio" name="option" className="absolute opacity-0" disabled={out} checked={vid === x.id} onChange={() => { setVid(x.id); setAsk(false); setN(1); }} />{x.name}{x.price !== null && x.price !== undefined && <span className="ml-2 text-sm opacity-80">{formatPrice(x.price)}</span>}
              </label>); })}
          </div>
          <p id="opt-err" role="alert" className="mt-2 text-sm text-alerte">{ask ? "Choisissez une option pour continuer." : ""}</p>
        </fieldset>
      )}
      <div className="flex flex-wrap items-stretch gap-3"><Qty value={n} max={max} onChange={setN} label={product.name} /><button className="btn btn-noir min-w-56 flex-1" onClick={add} disabled={busy}>{busy ? "Un instant…" : "Ajouter au panier"}</button></div>
      <p role="alert" className="text-sm text-alerte">{error ?? ""}</p>
      {stock !== null && stock > 0 && stock <= 3 && <p className="text-sm">Plus que {stock} en stock.</p>}
    </div>
  );
}
export function Gallery({ images, name }: { images: { id: string; alt: string }[]; name: string }) {
  const [i, setI] = useState(0), zoom = useRef<HTMLDialogElement>(null), cur = images[i];
  if (!cur) return <div className="photo cadre grid aspect-square place-items-center"><img src="/brand/mark.png" alt="" width={259} height={182} className="!h-auto !w-32 opacity-50" /></div>;
  const move = (d: number) => setI((i + d + images.length) % images.length);
  return (
    <div>
      <button className="photo cadre relative block aspect-square w-full" onClick={() => zoom.current?.showModal()} aria-label={`Agrandir la photographie de ${name}`}>
        <img key={cur.id} src={src(cur.id, 1080)} srcSet={[640, 1080, 1600].map((w) => `${src(cur.id, w)} ${w}w`).join(", ")} sizes="(min-width: 1024px) 52vw, 100vw" alt={cur.alt || name} width={1080} height={1080} fetchPriority="high" />
        <span className="absolute right-5 top-5 grid size-11 place-items-center rounded-full bg-blanc"><Icon name="plus" /></span>
      </button>
      {images.length > 1 && <ul className="mt-4 flex flex-wrap gap-3">{images.map((m, k) => <li key={m.id}><button onClick={() => setI(k)} aria-label={`Photographie ${k + 1}`} aria-current={k === i} className="photo cadre-s block size-20 opacity-60 aria-[current=true]:opacity-100 aria-[current=true]:ring-1 aria-[current=true]:ring-noir sm:size-24"><img src={src(m.id, 320)} alt="" width={96} height={96} loading="lazy" /></button></li>)}</ul>}
      <dialog ref={zoom} aria-label={`Photographie de ${name}`} className="fixed inset-0 h-dvh w-screen bg-blanc" onKeyDown={(e) => { if (images.length > 1 && e.key === "ArrowRight") move(1); if (images.length > 1 && e.key === "ArrowLeft") move(-1); }}>
        <div className="h-full w-full overflow-auto"><img src={src(cur.id, 1600)} loading="lazy" alt={cur.alt || name} className="m-auto h-full w-full object-contain" /></div>
        <button className="fixed right-4 top-4 grid size-12 place-items-center rounded-full bg-ivoire" onClick={() => zoom.current?.close()} aria-label="Fermer"><Icon name="close" className="size-6" /></button>
        {images.length > 1 && <div className="fixed inset-x-0 bottom-6 flex justify-center gap-3"><button className="grid size-12 place-items-center rounded-full bg-ivoire" onClick={() => move(-1)} aria-label="Précédente"><Icon name="left" /></button><button className="grid size-12 place-items-center rounded-full bg-ivoire" onClick={() => move(1)} aria-label="Suivante"><Icon name="chevron" /></button></div>}
      </dialog>
    </div>
  );
}
