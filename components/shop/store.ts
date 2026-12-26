"use client";
import { useSyncExternalStore } from "react";
import type { CartLine, CartView } from "@/lib/cart";

type Removed = { line: CartLine; at: number };
/** « sync » : une quantité vient de changer à l'écran, le serveur recalcule les montants. */
type State = { cart: CartView | null; busy: boolean; sync: boolean; error: string | null; open: boolean; zone: number | null; removed: Removed | null };
let state: State = { cart: null, busy: false, sync: false, error: null, open: false, zone: null, removed: null };
const initial = state, subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const useCart = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state, () => initial);
export const openCart = (open: boolean) => set({ open });
export const clearError = () => set({ error: null });
export const forget = () => set({ removed: null });

const OFF = "Connexion interrompue. Vérifiez votre réseau, puis réessayez.";
/** Les demandes partent une par une, dans l'ordre : deux ajouts rapides ne se croisent jamais. */
let file: Promise<unknown> = Promise.resolve(), vol = 0;
const post = (body: Record<string, unknown>) => { const go = () => envoyer(body).finally(() => { vol--; }), p = vol++ ? file.then(go, go) : go(); file = p.catch(() => {}); return p; };
const envoyer = async (body: Record<string, unknown>) => { const r = await fetch("/api/cart", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, zone: state.zone }) }); return { ok: r.ok, d: await r.json() }; };

export async function refreshCart(zone = state.zone) {
  if (zone !== state.zone) set({ zone });
  const turn = seq, r = await fetch(`/api/cart${zone ? `?zone=${zone}` : ""}`, { cache: "no-store" }).catch(() => null);
  if (!r?.ok) return; const cart = await r.json(); if (turn === seq && zone === state.zone) set({ cart });
}
export async function cartAction(body: Record<string, unknown>): Promise<boolean> {
  set({ busy: true, error: null });
  try {
    if (wait.size) await flush();
    const turn = ++seq, { ok, d } = await post(body);
    if (!ok) { set({ busy: false, error: d.error ?? "Une erreur est survenue.", ...(d.cart ? { cart: d.cart } : {}) }); return false; }
    set({ busy: false, ...(turn === seq ? { cart: d } : {}) }); return true;
  } catch { set({ busy: false, error: OFF }); return false; }
}

/* Quantités : l'écran répond aussitôt, puis une seule requête part quand le client a fini d'appuyer. Le montant du serveur fait toujours foi. */
let seq = 0, timer: ReturnType<typeof setTimeout> | undefined;
const wait = new Map<number, number>();
async function flush() {
  clearTimeout(timer); const turn = seq, todo = [...wait]; wait.clear();
  try {
    let last: { ok: boolean; d: CartView & { error?: string; cart?: CartView } } | null = null;
    for (const [id, quantity] of todo) { last = await post({ action: "quantity", id, quantity }); if (!last.ok) break; }
    if (!last || turn !== seq) return;
    if (last.ok) set({ cart: last.d, sync: false }); else set({ sync: false, error: last.d.error ?? "Une erreur est survenue.", ...(last.d.cart ? { cart: last.d.cart } : {}) });
  } catch { if (turn === seq) { set({ sync: false, error: OFF }); refreshCart(); } }
}
if (typeof window !== "undefined") addEventListener("pagehide", () => { if (wait.size) flush(); });
export function setQty(id: number, quantity: number) {
  const c = state.cart; if (!c) return;
  const lines = quantity ? c.lines.map((l) => (l.id === id ? { ...l, quantity, available: quantity <= l.max } : l)) : c.lines.filter((l) => l.id !== id), subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  seq++; wait.set(id, quantity); clearTimeout(timer); timer = setTimeout(flush, quantity ? 260 : 0);
  set({ sync: true, error: null, cart: { ...c, lines, count: lines.reduce((s, l) => s + l.quantity, 0), subtotal, total: Math.max(0, c.total + subtotal - c.subtotal) } });
}
let oubli: ReturnType<typeof setTimeout> | undefined;
export function removeLine(line: CartLine) {
  setQty(line.id, 0); set({ removed: { line, at: Date.now() } }); clearTimeout(oubli); oubli = setTimeout(forget, 8000);
}
export async function undoRemove() { const r = state.removed; if (!r) return; set({ removed: null }); await cartAction({ action: "add", id: r.line.productId, variantId: r.line.variantId, quantity: r.line.quantity }); }

/** Garde ce que le client écrit dans le formulaire. Une panne ici ne le gêne pas : il peut continuer et commander. */
export const garder = (d: { name: string; phone: string; address: string; comment: string; zone: number | null }) => fetch("/api/cart", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "draft", ...d }) }).then((r) => r.ok, () => false);
