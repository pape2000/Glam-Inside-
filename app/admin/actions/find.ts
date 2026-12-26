"use server";
import { requireAdmin } from "@/lib/auth";
import { fold } from "@/lib/catalogue";
import { sql } from "@/lib/db";
import { GROUPS, groupOf } from "@/lib/order-status";
import { formatPrice } from "@/lib/pricing";
export type Found = { title: string; text: string; href: string; icon: string; image?: string | null };
/** Lecture seule : commandes et produits qui répondent à la recherche. */
export async function quickFind(raw: string): Promise<Found[]> {
  await requireAdmin();
  const q = String(raw).trim().slice(0, 60), words = fold(q).split(/\s+/).filter(Boolean).slice(0, 5).map((w) => `%${w.replace(/[\\%_]/g, "\\$&")}%`), digits = q.replace(/\D/g, "");
  if (q.length < 2 || !words.length) return [];
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const [orders, products] = await Promise.all([
    sql`select id, customer_name, phone, total, status from orders where customer_name ilike ${like} ${digits.length >= 2 ? sql`or id::text = ${digits} or regexp_replace(phone, '\\D', '', 'g') like ${`%${digits}%`}` : sql``} order by id desc limit 5`,
    sql`select id, name, kind, price, image_id, status from product_cards where search_text like all(${words}) and status <> 'deleted' order by available desc, name limit 6`,
  ]);
  return [...orders.map((o) => ({ title: `Commande n° ${o.id}, ${o.customer_name}`, text: `${GROUPS[groupOf(o.status)]} · ${formatPrice(o.total)} · ${o.phone}`, href: `/admin/commandes/${o.id}`, icon: "receipt" })),
    ...products.map((p) => ({ title: p.name, text: [p.kind, formatPrice(p.price)].filter(Boolean).join(" · "), href: `/admin/produits/${p.id}`, icon: "box", image: p.image_id }))];
}
