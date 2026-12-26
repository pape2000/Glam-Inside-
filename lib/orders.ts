import "server-only";
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { sql } from "./db";
import { cartId, loadLines, nouveauPanier, priceCart, ShopError } from "./cart";
import { formatPrice, phoneKey, type Zone } from "./pricing";
import { availableProviders } from "./payments";
import { NEXT_STATUS, ORDER_STATUS, type OrderStatus } from "./order-status";
import { notifyOrder, sweepMails } from "./notify";
import { siteUrl } from "./settings";

export type CheckoutInput = { name: string; phone: string; address: string; comment: string; zoneId: number; payment: string; expectedTotal: number; visitId?: string };

export async function placeOrder(i: CheckoutInput): Promise<{ token: string; redirect: string | null }> {
  const provider = availableProviders().find((p) => p.id === i.payment);
  if (!provider) throw new ShopError("Ce moyen de paiement n'est pas disponible.");
  const cart = await cartId();
  if (!cart) throw new ShopError("Votre panier est vide.");
  const order = await sql.begin(async (tx) => {
    const db = tx as unknown as typeof sql;
    const [c] = await tx`select id, status, promo_code, recovery from carts where id = ${cart} for update`;
    if (c?.status === "ordered") { const [o] = await tx`select id, token, total from orders where cart_id = ${cart}`; return { ...o, replay: true } as unknown as { id: number; token: string; total: number; replay: boolean }; }
    const lines = c ? await loadLines(db, cart, true) : [];
    if (!lines.length) throw new ShopError("Votre panier est vide.");
    const short = lines.find((l) => !l.available);
    if (short) throw new ShopError(short.max ? `${short.name} : il en reste ${short.max}. Ajustez votre panier.` : `${short.name} n'est plus disponible. Retirez cet article pour continuer.`);
    const [z] = await tx`select * from delivery_zones where id = ${i.zoneId} and active`;
    if (!z) throw new ShopError("Choisissez une zone de livraison valide.");
    const zone: Zone = { id: z.id, name: z.name, areas: z.areas, fee: z.fee, freeFrom: z.free_from, delay: z.delay, onCall: z.on_call };
    let t = await priceCart(lines, c.promo_code, zone);
    const key = phoneKey(i.phone);
    if (t.promo) {
      const [p] = await tx`select uses, max_uses, per_customer from promotions where id = ${t.promo.id} for update`;
      const [{ n }] = await tx`select count(*)::int n from orders where promotion_id = ${t.promo.id} and phone_key = ${key} and status not in ('cancelled','refunded')`;
      if (p.max_uses !== null && p.uses >= p.max_uses) throw new ShopError("Cette promotion vient d'atteindre sa limite d'utilisation.");
      if (p.per_customer !== null && n >= p.per_customer) {
        if (t.promo.code) throw new ShopError("Vous avez déjà utilisé ce code le nombre de fois autorisé.");
        t = { ...t, discount: 0, promo: null, promotion: null };
        t.shipping = zone.onCall ? 0 : zone.freeFrom !== null && t.subtotal >= zone.freeFrom ? 0 : zone.fee; t.total = t.subtotal + t.shipping;
      }
    }
    if (c.promo_code && t.codeError) throw new ShopError(t.codeError);
    if (t.total !== i.expectedTotal) throw new ShopError(`Le total a changé : il est maintenant de ${formatPrice(t.total)}. Vérifiez le récapitulatif, puis validez à nouveau.`);
    const [o] = await tx`insert into orders ${tx({
      cart_id: cart, customer_name: i.name, phone: i.phone, phone_key: key, address: i.address, comment: i.comment,
      zone_id: zone.id, zone_name: zone.name, zone_delay: zone.delay, subtotal: t.subtotal, discount: t.discount, shipping: t.shipping!, shipping_pending: !!zone.onCall, total: t.total,
      promotion_id: t.promo?.id ?? null, promotion_label: t.promo ? t.promo.code ?? t.promo.name : null, payment_method: provider.id, payment_status: provider.id === "cod" ? "unpaid" : "pending",
    })} returning id, token, total`;
    await tx`insert into order_items ${tx(lines.map((l) => ({ order_id: o.id, product_id: l.productId, variant_id: l.variantId, name: l.name, variant_name: l.variant, media_id: l.imageId, unit_price: l.unitPrice, quantity: l.quantity })))}`;
    for (const l of lines) {
      if (l.variantId) await tx`update product_variants set stock = stock - ${l.quantity} where id = ${l.variantId} and stock is not null`;
      await tx`update products set sales_count = sales_count + ${l.quantity}, stock = case when ${l.variantId === null} and stock is not null then stock - ${l.quantity} else stock end where id = ${l.productId}`;
    }
    if (t.promo) await tx`update promotions set uses = uses + 1 where id = ${t.promo.id}`;
    await tx`insert into deliveries (order_id) values (${o.id})`;
    await tx`insert into order_emails (order_id) values (${o.id})`;
    await tx`insert into order_events (order_id, kind, detail, actor) values (${o.id}, 'created', 'Commande passée sur la boutique', 'client')`;
    await tx`update carts set status = 'ordered', customer_name = ${i.name}, phone = ${i.phone}, recovery = case when recovery = 'contacted' then 'recovered' else recovery end, updated_at = now() where id = ${cart}`;
    // Les autres paniers laissés par la même personne ne comptent plus comme abandonnés : elle vient de commander.
    const autres = await tx`update carts set merged_into = ${cart} where id <> ${cart} and status = 'active' and merged_into is null and updated_at > now() - interval '90 days' and phone is not null and regexp_replace(regexp_replace(phone, '\\D', '', 'g'), '^(00221|221)(?=\\d{9}$)', '') = ${key} returning recovery`;
    if (autres.some((x) => x.recovery === "contacted")) await tx`update carts set recovery = 'recovered' where id = ${cart}`;
    if (i.visitId) await tx`insert into analytics_events (visit_id, type, path, order_id) select id, 'order_placed', '/commande', ${o.id} from visits where id = ${i.visitId}`;
    return { id: o.id, token: o.token, total: o.total, replay: false } as { id: number; token: string; total: number; replay: boolean };
  });
  // La commande est enregistrée. L'e-mail part une fois la réponse rendue au client, qui n'attend rien.
  if (!order.replay) after(async () => { await notifyOrder(order.id); await sweepMails(); });
  let redirect: string | null = null;
  if (provider.id !== "cod" && !order.replay) {
    try {
      const s = await provider.start({ orderId: order.id, token: order.token, amount: order.total, baseUrl: siteUrl() });
      if (s) { await sql`insert into payments ${sql({ order_id: order.id, provider: provider.id, amount: order.total, status: "pending", provider_ref: s.ref })}`; redirect = s.redirect; }
    } catch (e) {
      console.error("[paiement]", e);
      await sql`update orders set payment_status = 'failed' where id = ${order.id}`;
      await sql`insert into order_events (order_id, kind, detail) values (${order.id}, 'payment', 'Le service de paiement n''a pas répondu')`;
    }
  }
  await nouveauPanier();
  revalidateTag("catalog", { expire: 0 });
  return { token: order.token, redirect };
}

export async function changeStatus(orderId: number, to: OrderStatus, actor: string) {
  await sql.begin(async (tx) => {
    const [o] = await tx`select status, payment_status, promotion_id, shipping_pending from orders where id = ${orderId} for update`;
    if (!o) throw new ShopError("Commande introuvable.");
    const from = o.status as OrderStatus;
    if (!NEXT_STATUS[from].includes(to)) throw new ShopError(`Passage impossible de « ${ORDER_STATUS[from]} » à « ${ORDER_STATUS[to]} ».`);
    if (to !== "cancelled" && o.shipping_pending) throw new ShopError("Indiquez d'abord les frais de livraison convenus avec le client.");
    if (to === "refunded" && o.payment_status !== "paid") throw new ShopError("Remboursement impossible : aucun paiement n'a été enregistré.");
    if (to === "cancelled" || (to === "refunded" && from === "delivered")) {
      // Une annulation remet les articles en stock ; un remboursement après livraison n'y touche pas.
      const items = await tx`select product_id, variant_id, quantity from order_items where order_id = ${orderId} and product_id is not null order by product_id`;
      for (const l of items) {
        const back = to === "cancelled" ? l.quantity : 0;
        if (l.variant_id && back) await tx`update product_variants set stock = stock + ${back} where id = ${l.variant_id} and stock is not null`;
        await tx`update products set sales_count = greatest(0, sales_count - ${l.quantity}), stock = case when ${l.variant_id === null} and stock is not null then stock + ${back} else stock end where id = ${l.product_id}`;
      }
      if (o.promotion_id) await tx`update promotions set uses = greatest(0, uses - 1) where id = ${o.promotion_id}`;
    }
    await tx`update orders set status = ${to} ${to === "refunded" ? tx`, payment_status = 'refunded'` : tx``} where id = ${orderId}`;
    if (to === "refunded") await tx`update payments set status = 'refunded', updated_at = now() where order_id = ${orderId} and status = 'paid'`;
    if (to === "shipped") await tx`update deliveries set status = 'in_transit', updated_at = now() where order_id = ${orderId}`;
    if (to === "delivered") await tx`update deliveries set status = 'delivered', updated_at = now() where order_id = ${orderId}`;
    await tx`insert into order_events ${tx({ order_id: orderId, kind: "status", detail: `${ORDER_STATUS[from]} → ${ORDER_STATUS[to]}`, actor })}`;
  });
  revalidateTag("catalog", { expire: 0 });
}

/** Fixe les frais convenus par téléphone. Impossible une fois la commande payée ou close. */
export async function setShipping(orderId: number, fee: number, actor: string) {
  const r = await sql`update orders set shipping = ${fee}, total = subtotal - discount + ${fee}, shipping_pending = false where id = ${orderId} and shipping_pending and payment_status <> 'paid' and status = 'pending' returning id`;
  if (!r.length) throw new ShopError("Les frais de cette commande ne sont plus modifiables.");
  await sql`insert into order_events ${sql({ order_id: orderId, kind: "shipping", detail: `Frais de livraison convenus : ${fee ? formatPrice(fee) : "offerts"}`, actor })}`;
}

/** Seul point d'entrée qui marque une commande payée : notification signée du fournisseur, ou encaissement constaté par le propriétaire. */
export async function confirmPayment(o: { orderId: number; provider: string; amount: number; ref: string | null; by: string }) {
  await sql.begin(async (tx) => {
    const [order] = await tx`select total, payment_status, shipping_pending from orders where id = ${o.orderId} for update`;
    if (!order) throw new ShopError("Commande introuvable.");
    if (order.payment_status === "paid") return;
    if (order.shipping_pending) throw new ShopError("Indiquez d'abord les frais de livraison convenus avec le client.");
    if (order.payment_status === "refunded") throw new ShopError("Cette commande a déjà été remboursée.");
    if (order.total !== o.amount) throw new ShopError("Le montant reçu ne correspond pas au total de la commande.");
    const upd = o.ref ? await tx`update payments set status = 'paid', confirmed_by = ${o.by}, updated_at = now() where provider_ref = ${o.ref} and order_id = ${o.orderId} returning id` : [];
    if (!upd.length) await tx`insert into payments ${tx({ order_id: o.orderId, provider: o.provider, amount: o.amount, status: "paid", provider_ref: o.ref, confirmed_by: o.by })}`;
    await tx`update orders set payment_status = 'paid' where id = ${o.orderId}`;
    await tx`insert into order_events ${tx({ order_id: o.orderId, kind: "payment", detail: `Paiement reçu : ${formatPrice(o.amount)}`, actor: o.by })}`;
  });
}
