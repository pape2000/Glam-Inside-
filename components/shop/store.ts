"use client";
import { useSyncExternalStore } from "react";
import type { CartView } from "@/lib/cart";

type State = { cart: CartView | null; busy: boolean; error: string | null; open: boolean; zone: number | null };
let state: State = { cart: null, busy: false, error: null, open: false, zone: null };
const initial = state, subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const useCart = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state, () => initial);
export const openCart = (open: boolean) => set({ open });
export const clearError = () => set({ error: null });

export async function refreshCart(zone = state.zone) {
  const r = await fetch(`/api/cart${zone ? `?zone=${zone}` : ""}`, { cache: "no-store" }).catch(() => null);
  if (r?.ok) set({ cart: await r.json(), zone });
}
export async function cartAction(body: Record<string, unknown>): Promise<boolean> {
  set({ busy: true, error: null });
  try {
    const r = await fetch("/api/cart", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, zone: state.zone }) });
    const d = await r.json();
    if (!r.ok) { set({ busy: false, error: d.error ?? "Une erreur est survenue.", ...(d.cart ? { cart: d.cart } : {}) }); return false; }
    set({ cart: d, busy: false }); return true;
  } catch { set({ busy: false, error: "Connexion interrompue. Vérifiez votre réseau, puis réessayez." }); return false; }
}
