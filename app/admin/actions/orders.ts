"use server";
import { act, bool, int, str, type Result } from "@/lib/action";
import { logActivity } from "@/lib/auth";
import { ShopError } from "@/lib/cart";
import { sql } from "@/lib/db";
import { resendOrder } from "@/lib/notify";
import { changeStatus, confirmPayment, setShipping } from "@/lib/orders";
import { DELIVERY_STATUS, NEXT_STATUS, ORDER_STATUS, type DeliveryStatus, type OrderStatus } from "@/lib/order-status";

export const setStatus = async (id: number, to: OrderStatus): Promise<Result> => act(async (a) => {
  if (!Object.hasOwn(ORDER_STATUS, to)) throw new ShopError("Statut inconnu.");
  await changeStatus(Number(id), to, a.name); await logActivity(a, "statut", "commande", id, ORDER_STATUS[to]);
  return `Commande n° ${id} : ${ORDER_STATUS[to].toLowerCase()}.`;
});
/** « Marquer comme livrée » : frais éventuels, livraison, puis encaissement si le propriétaire l'a confirmé. */
export const deliverOrder = async (id: number, fee: number | null, cash: boolean): Promise<Result> => act(async (a) => {
  const oid = Number(id), [o] = await sql`select status, payment_status, payment_method, shipping_pending from orders where id = ${oid}`; if (!o) throw new ShopError("Commande introuvable.");
  if (o.status === "delivered") throw new ShopError("Cette commande est déjà livrée."); if (["cancelled", "refunded"].includes(o.status)) throw new ShopError("Cette commande est close.");
  if (o.shipping_pending) { if (fee === null || !Number.isSafeInteger(fee) || fee < 0 || fee > 1e7) throw new ShopError("Indiquez les frais de livraison convenus."); await setShipping(oid, fee, a.name); }
  await changeStatus(oid, "delivered", a.name);
  if (cash && o.payment_status !== "paid") { const [t] = await sql`select total from orders where id = ${oid}`; await confirmPayment({ orderId: oid, provider: o.payment_method, amount: t.total, ref: null, by: a.name }); }
  await logActivity(a, "statut", "commande", oid, "Livrée"); return `Commande n° ${oid} livrée.${cash ? " Paiement enregistré." : ""}`;
});
export const receivePayment = async (id: number): Promise<Result> => act(async (a) => {
  const [o] = await sql`select total, payment_method, status from orders where id = ${Number(id)}`;
  if (!o) throw new ShopError("Commande introuvable.");
  if (o.status === "cancelled") throw new ShopError("Cette commande est annulée.");
  await confirmPayment({ orderId: Number(id), provider: o.payment_method, amount: o.total, ref: null, by: a.name });
  await logActivity(a, "paiement reçu", "commande", id); return "Paiement enregistré.";
});
export const saveDelivery = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const id = int(f, "id", "Commande", { required: true })!, to = str(f, "status") as DeliveryStatus;
  if (!Object.hasOwn(DELIVERY_STATUS, to)) throw new ShopError("Statut inconnu.");
  const [d] = await sql`select d.status, o.status ostatus from deliveries d join orders o on o.id = d.order_id where order_id = ${id}`;
  if (!d) throw new ShopError("Livraison introuvable.");
  if (["cancelled", "refunded"].includes(d.ostatus)) throw new ShopError("Cette commande est close.");
  if (d.status !== to && ["in_transit", "delivered"].includes(to) && d.ostatus === "pending") throw new ShopError("Confirmez la commande avant de l'expédier.");
  await sql`update deliveries set ${sql({ courier_name: str(f, "courier_name", 100), courier_phone: str(f, "courier_phone", 30), note: str(f, "note", 500) })}, updated_at = now() where order_id = ${id}`;
  if (d.status !== to) {
    await sql`update deliveries set status = ${to} where order_id = ${id}`;
    await sql`insert into order_events ${sql({ order_id: id, kind: "delivery", detail: `Livraison : ${DELIVERY_STATUS[to]}${str(f, "courier_name") ? ` (${str(f, "courier_name")})` : ""}`, actor: a.name })}`;
    // Le statut de la commande suit celui de la livraison.
    let cur = d.ostatus as OrderStatus;
    if (to === "in_transit" && NEXT_STATUS[cur].includes("shipped")) await changeStatus(id, "shipped", a.name);
    if (to === "delivered") { if (NEXT_STATUS[cur].includes("shipped")) { await changeStatus(id, "shipped", a.name); cur = "shipped"; } if (cur === "shipped") await changeStatus(id, "delivered", a.name); }
  }
  await logActivity(a, "livraison", "commande", id, DELIVERY_STATUS[to]); return "Livraison mise à jour.";
});
export const saveShipping = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const id = int(f, "id", "Commande", { required: true })!, fee = int(f, "fee", "Frais de livraison", { required: true, max: 1e7 })!;
  await setShipping(id, fee, a.name); await logActivity(a, "frais de livraison", "commande", id, String(fee)); return "Frais enregistrés. Le total est à jour.";
});
export const saveNote = async (_: Result, f: FormData): Promise<Result> => act(async () => { await sql`update orders set admin_note = ${str(f, "note", 1000)} where id = ${int(f, "id", "Commande", { required: true })}`; return "Note enregistrée."; });
export const resendMail = async (id: number): Promise<Result> => act(async (a) => {
  const r = await resendOrder(Number(id)); if (r.relais) { await logActivity(a, "e-mail renvoyé", "commande", id); return { relais: true }; } if (!r.ok) throw new ShopError(r.error);
  await logActivity(a, "e-mail renvoyé", "commande", id); return "E-mail envoyé.";
});
export const markContacted = async (id: string): Promise<Result> => act(async (a) => {
  const r = await sql`update carts set recovery = 'contacted', contacted_at = now() where id = ${id} and phone is not null and status = 'active' returning id`;
  if (!r.length) throw new ShopError("Ce panier n'a pas de numéro de téléphone, ou il vient d'être commandé.");
  await logActivity(a, "relance", "panier", id); return "Relance notée.";
});
export const eraseCartContact = async (id: string): Promise<Result> => act(async (a) => {
  const r = await sql`update carts set customer_name = null, phone = null, address = null, comment = null, zone_id = null where id = ${id} and status = 'active' returning id`;
  if (!r.length) throw new ShopError("Ce panier vient d'être commandé : ses coordonnées sont celles de la commande.");
  await logActivity(a, "coordonnées effacées", "panier", id); return "Coordonnées effacées. Le panier reste compté.";
});
export const saveZone = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const id = int(f, "id", "Zone"), v = { name: str(f, "name", 80), areas: str(f, "areas", 1500).split(/[,\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 80), on_call: bool(f, "on_call"), fee: bool(f, "on_call") ? 0 : int(f, "fee", "Frais", { required: true })!, free_from: bool(f, "on_call") ? null : int(f, "free_from", "Livraison offerte dès", { min: 1 }), delay: str(f, "delay", 80), active: bool(f, "active") };
  if (!v.name) throw new ShopError("Donnez un nom à la zone.");
  if (id) await sql`update delivery_zones set ${sql(v)} where id = ${id}`; else { const [{ n }] = await sql`select coalesce(max(position), 0) + 1 as n from delivery_zones`; await sql`insert into delivery_zones ${sql({ ...v, position: n })}`; }
  await logActivity(a, id ? "modification" : "création", "zone", id ?? "", v.name); return "Zone enregistrée.";
});
export const deleteZone = async (id: number): Promise<Result> => act(async (a) => { await sql`delete from delivery_zones where id = ${Number(id)}`; await logActivity(a, "suppression", "zone", id); return "Zone supprimée."; });
export const toggleZone = async (id: number): Promise<Result> => act(async () => { const [z] = await sql`update delivery_zones set active = not active where id = ${Number(id)} returning active`; return z?.active ? "Zone activée." : "Zone désactivée."; });
