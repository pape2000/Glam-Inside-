import "server-only";
import { sql } from "./db";
export const DELAI = "1 hour", GARDE_JOURS = 90;
/** Un panier est toujours dans un seul état, déduit de sa dernière activité : il ne peut donc pas être compté deux fois. */
export const ETATS = { abandonne: ["Abandonné", "alerte"], encours: ["En cours de commande", "info"], cree: ["Panier créé", "neutre"], commande: ["Commandé", "ok"] } as const;
export type Etat = keyof typeof ETATS;
export const etatSql = () => sql`case when c.status = 'ordered' then 'commande' when c.updated_at <= now() - ${DELAI}::interval then 'abandonne' when c.checkout_at is not null then 'encours' else 'cree' end`;
/** Paniers à compter : non vides, et jamais un doublon déjà rattaché à un autre panier. */
export const comptes = () => sql`c.merged_into is null and exists (select 1 from cart_items i where i.cart_id = c.id)`;
export async function resumePaniers(): Promise<Record<Etat, { n: number; valeur: number }>> {
  const r = await sql`select e, count(*)::int n, coalesce(sum(v), 0)::int v from (select ${etatSql()} e, coalesce((select subtotal from orders where cart_id = c.id), (select sum(i.quantity * coalesce(v.price, p.price)) from cart_items i join products p on p.id = i.product_id left join product_variants v on v.id = i.variant_id where i.cart_id = c.id)) v from carts c where ${comptes()}) x group by 1`;
  const o = { abandonne: { n: 0, valeur: 0 }, encours: { n: 0, valeur: 0 }, cree: { n: 0, valeur: 0 }, commande: { n: 0, valeur: 0 } };
  for (const x of r) o[x.e as Etat] = { n: x.n, valeur: x.v }; return o;
}
/** Coordonnées d'un panier jamais commandé : retirées après 90 jours. Le panier et ses articles restent dans les statistiques. */
export const oublierCoordonnees = () => sql`update carts set customer_name = null, phone = null, address = null, comment = null, zone_id = null where status = 'active' and updated_at < now() - make_interval(days => ${GARDE_JOURS}) and coalesce(customer_name, phone, address, comment) is not null`;
