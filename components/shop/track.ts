"use client";
type Ev = "page_view" | "view_product" | "add_to_cart" | "begin_checkout" | "purchase";
type W = Window & { fbq?: (...a: unknown[]) => void; ttq?: { track(e: string, d?: unknown): void; page(): void }; snaptr?: (...a: unknown[]) => void; gtag?: (...a: unknown[]) => void; __giPixels?: { provider: string; events: string[] }[] };
const mem: Record<string, string> = {};
const store = (k: "localStorage" | "sessionStorage", key: string) => {
  try { let v = window[k].getItem(key); if (!v) window[k].setItem(key, (v = crypto.randomUUID())); return v; } catch { return (mem[key] ??= crypto.randomUUID()); }
};
export const visitId = () => store("sessionStorage", "gi_visite");
export function track(type: Ev | "ping" | "leave", d: { productId?: number; value?: number; name?: string; orderId?: number } = {}) {
  if (type !== "purchase")
    fetch("/api/track", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, visit: visitId(), visitor: store("localStorage", "gi_visiteur"), path: location.pathname, referrer: document.referrer && !document.referrer.startsWith(location.origin) ? new URL(document.referrer).hostname : "", productId: d.productId }) }).catch(() => {});
  if (type !== "ping" && type !== "leave") pixels(type, d);
}
const NAMES: Record<string, Partial<Record<Ev, string>>> = {
  meta: { view_product: "ViewContent", add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "Purchase" },
  tiktok: { view_product: "ViewContent", add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "CompletePayment" },
  snapchat: { view_product: "VIEW_CONTENT", add_to_cart: "ADD_CART", begin_checkout: "START_CHECKOUT", purchase: "PURCHASE" },
  google: { view_product: "view_item", add_to_cart: "add_to_cart", begin_checkout: "begin_checkout", purchase: "purchase" },
};
const pending: [Ev, Parameters<typeof pixels>[1]][] = [];
export const flushPixels = () => pending.splice(0).forEach(([t, d]) => pixels(t, d));
function pixels(type: Ev, d: { productId?: number; value?: number; name?: string; orderId?: number }) {
  const w = window as W;
  // Avant l'accord du visiteur ou le chargement du pixel, l'événement attend ; il est perdu en cas de refus.
  if (!w.__giPixels) { if (pending.length < 20) pending.push([type, d]); return; }
  for (const p of w.__giPixels) {
    const n = NAMES[p.provider]?.[type];
    if (!n || !p.events.includes(type)) continue;
    const base = { currency: "XOF", value: d.value ?? 0 }, ids = d.productId ? { content_ids: [String(d.productId)], content_type: "product", content_name: d.name } : {};
    if (p.provider === "meta") w.fbq?.("track", n, { ...base, ...ids }, d.orderId ? { eventID: `cmd-${d.orderId}` } : undefined);
    if (p.provider === "tiktok") w.ttq?.track(n, { ...base, content_id: d.productId && String(d.productId), content_type: "product" });
    if (p.provider === "snapchat") w.snaptr?.("track", n, { currency: "XOF", price: d.value ?? 0, item_ids: d.productId ? [String(d.productId)] : undefined, transaction_id: d.orderId });
    if (p.provider === "google") w.gtag?.("event", n, { ...base, transaction_id: d.orderId });
  }
}
