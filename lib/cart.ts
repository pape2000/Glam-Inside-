import "server-only";
import { cookies } from "next/headers";
import { sql } from "./db";
import { computeTotals, type PricedLine, type Zone } from "./pricing";
import { getZones, loadPromotions } from "./shop";

const COOKIE = "gi_panier";
const UUID = /^[0-9a-f-]{36}$/;
export type CartLine = { id: number; productId: number; variantId: number | null; slug: string; name: string; variant: string | null; imageId: string | null; unitPrice: number; compareAt: number | null; quantity: number; max: number; available: boolean };
export type CartView = { lines: CartLine[]; count: number; subtotal: number; discount: number; promotion: { name: string; code: string | null } | null; code: string | null; codeError: string | null; shipping: number | null; shippingPending: boolean; total: number; zones: Zone[]; issues: string[] };

export async function cartId() {
  const v = (await cookies()).get(COOKIE)?.value;
  return v && UUID.test(v) ? v : null;
}
export async function clearCartCookie() { (await cookies()).delete(COOKIE); }
async function ensureCart() {
  const id = await cartId();
  if (id) { const [c] = await sql`select id from carts where id = ${id} and status = 'active'`; if (c) return id; }
  const [c] = await sql`insert into carts default values returning id`;
  (await cookies()).set(COOKIE, c.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.ALLOW_INSECURE_COOKIES, maxAge: 60 * 60 * 24 * 60, path: "/" });
  return c.id as string;
}

export async function loadLines(db: typeof sql, id: string, lock = false): Promise<(CartLine & { categoryIds: number[] })[]> {
  if (lock) {
    // Verrouille produits et variantes dans un ordre stable avant de lire les stocks.
    await db`select id from products where id in (select product_id from cart_items where cart_id = ${id}) order by id for update`;
    await db`select id from product_variants where id in (select variant_id from cart_items where cart_id = ${id}) order by id for update`;
  }
  const rows = await db`
    select i.id, i.product_id, i.variant_id, i.quantity, c.slug, c.name, c.image_id, c.category_ids, c.variant_count, c.status,
      coalesce(v.price, c.price) unit, case when v.price is null and c.compare_at > c.price then c.compare_at end compare_at, v.name variant, v.active vactive, case when i.variant_id is null then c.stock else v.stock end stock
    from cart_items i join product_cards c on c.id = i.product_id left join product_variants v on v.id = i.variant_id
    where i.cart_id = ${id} order by i.id`;
  return rows.map((r) => {
    const sellable = r.status === "published" && (r.variant_id ? r.vactive : r.variant_count === 0);
    const max = !sellable ? 0 : r.stock === null ? 50 : Math.min(50, r.stock);
    return { id: r.id, productId: r.product_id, variantId: r.variant_id, slug: r.slug, name: r.name, variant: r.variant, imageId: r.image_id, unitPrice: r.unit, compareAt: r.compare_at, quantity: r.quantity, max, available: max >= r.quantity, categoryIds: r.category_ids.map(Number) };
  });
}
export async function priceCart(lines: (CartLine & { categoryIds: number[] })[], code: string | null, zone: Zone | null) {
  const [automatic, byCode] = await Promise.all([loadPromotions("automatic"), code ? loadPromotions({ code }) : []]);
  const priced: PricedLine[] = lines.map((l) => ({ productId: l.productId, categoryIds: l.categoryIds, unitPrice: l.unitPrice, quantity: l.quantity }));
  const totals = computeTotals(priced, { code: byCode[0] ?? null, automatic }, zone);
  if (code && !byCode[0]) totals.codeError = "Ce code n'existe pas.";
  return { ...totals, promo: [byCode[0], ...automatic].find((p) => p && p.id === totals.promotion?.id) ?? null };
}
export async function getCart(zoneId?: number | null): Promise<CartView> {
  const id = await cartId(), zones = await getZones();
  const [cart] = id ? await sql`select promo_code from carts where id = ${id} and status = 'active'` : [];
  const lines = cart ? await loadLines(sql, id!) : [];
  const t = await priceCart(lines, cart?.promo_code ?? null, zones.find((z) => z.id === zoneId) ?? null);
  const issues = lines.filter((l) => !l.available).map((l) => (l.max === 0 ? `${l.name} n'est plus disponible.` : `${l.name} : il en reste ${l.max}.`));
  return { lines: lines.map(({ categoryIds: _, ...l }) => l), count: lines.reduce((s, l) => s + l.quantity, 0), subtotal: t.subtotal, discount: t.discount, promotion: t.promotion, code: cart?.promo_code ?? null, codeError: lines.length ? t.codeError : null, shipping: t.shipping, shippingPending: t.shippingPending, total: t.total, zones, issues };
}

export class ShopError extends Error {}
export async function addItem(productId: number, variantId: number | null, quantity: number) {
  const [p] = await sql`select variant_count, stock, status from product_cards where id = ${productId}`;
  if (!p || p.status !== "published") throw new ShopError("Cet article n'est plus disponible.");
  let stock = p.stock as number | null;
  if (p.variant_count > 0) {
    const [v] = await sql`select stock from product_variants where id = ${variantId} and product_id = ${productId} and active`;
    if (!v) throw new ShopError("Choisissez une option avant d'ajouter cet article.");
    stock = v.stock;
  } else variantId = null;
  const max = stock ?? 50;
  if (max < 1) throw new ShopError("Cet article est épuisé.");
  const id = await ensureCart();
  await sql`insert into cart_items ${sql({ cart_id: id, product_id: productId, variant_id: variantId, quantity: Math.min(quantity, max, 50) })}
    on conflict (cart_id, product_id, variant_id) do update set quantity = least(cart_items.quantity + excluded.quantity, ${Math.min(max, 50)}::int)`;
  await sql`update carts set updated_at = now() where id = ${id}`;
}
export async function setQuantity(itemId: number, quantity: number) {
  const id = await cartId(); if (!id) return;
  if (quantity < 1) await sql`delete from cart_items where id = ${itemId} and cart_id = ${id}`;
  else {
    const line = (await loadLines(sql, id)).find((l) => l.id === itemId);
    if (!line) return;
    await sql`update cart_items set quantity = ${Math.max(1, Math.min(quantity, line.max || 1))} where id = ${itemId} and cart_id = ${id}`;
  }
  await sql`update carts set updated_at = now() where id = ${id}`;
}
export async function setCode(code: string | null) {
  const id = await cartId(); if (!id) return;
  await sql`update carts set promo_code = ${code?.trim().toUpperCase().slice(0, 40) || null}, updated_at = now() where id = ${id} and status = 'active'`;
}
