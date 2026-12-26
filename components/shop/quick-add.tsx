"use client";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui";
import { cartAction, openCart } from "./store";
import { track } from "./track";
/** Ajout direct depuis la carte. Un produit à options renvoie vers sa fiche, où le client choisit. */
export function QuickAdd({ id, name, slug, price, options, fixe }: { id: number; name: string; slug: string; price: number; options: boolean; fixe?: boolean }) {
  const [busy, set] = useState(false), cls = fixe ? "sac z-10" : "ajout absolute bottom-3 right-3 z-10 inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-white px-3 text-sm font-medium text-noir shadow-[0_1px_10px_rgb(10_10_10/.1)] transition-colors hover:bg-noir hover:text-white";
  if (options) return <Link href={`/produit/${slug}`} className={cls} aria-label={`Choisir une option pour ${name}`}>{fixe ? <Icon name="bag" className="size-5" /> : <><span className="mot">Choisir</span><Icon name="chevron" className="size-4 flex-none" /></>}</Link>;
  return <button type="button" className={cls} disabled={busy} aria-label={`Ajouter ${name} au panier`} onClick={async () => { set(true); const ok = await cartAction({ action: "add", id, variantId: null, quantity: 1 }); set(false); if (ok) track("add_to_cart", { productId: id, value: price, name }); openCart(true); }}>{fixe ? <Icon name="bag" className="size-5" /> : <><span className="mot">{busy ? "Un instant" : "Ajouter"}</span><Icon name="plus" className="size-4 flex-none" /></>}</button>;
}
