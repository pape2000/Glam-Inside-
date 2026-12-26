import type { Metadata } from "next";
import { Act } from "@/components/admin/client";
import { Empty, fmtDate, Head, Info, OrderTabs, Pager, Panel, Pill, T } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { formatPrice, phoneKey } from "@/lib/pricing";
import { getSettings, siteUrl } from "@/lib/settings";
import { markContacted } from "../../../actions/orders";
export const metadata: Metadata = { title: "Paniers abandonnés" };
const N = 25;
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin(); const page = Math.max(1, Number((await searchParams).page) || 1), { brand } = await getSettings();
  const w = sql`((c.status = 'active' and c.updated_at < now() - interval '1 hour') or c.recovery = 'recovered') and exists (select 1 from cart_items where cart_id = c.id)`;
  const [rows, [{ n }]] = await Promise.all([sql`select c.*, (select jsonb_agg(jsonb_build_object('name', p.name, 'variant', v.name, 'q', i.quantity, 'price', coalesce(v.price, p.price)) order by i.id) from cart_items i join products p on p.id = i.product_id left join product_variants v on v.id = i.variant_id where i.cart_id = c.id) items from carts c where ${w} order by c.updated_at desc limit ${N} offset ${(page - 1) * N}`, sql`select count(*)::int n from carts c where ${w}`]);
  type I = { name: string; variant: string | null; q: number; price: number };
  return (
    <><Head title="Commandes" text="Paniers réels, sans activité depuis plus d'une heure et sans commande." /><OrderTabs current="/admin/commandes/paniers" />
      <div className="mb-6"><Info>Le formulaire de commande ne demande plus d&apos;accord de relance. Seuls les paniers dont le client avait déjà donné son accord peuvent être relancés.</Info></div>
      <Panel>{rows.length ? <><T head={["Produits", "Valeur", "Créé", "Dernière activité", "Client", "Récupération"]} min="58rem">{rows.map((c) => { const items = c.items as I[], total = items.reduce((s, i) => s + i.q * i.price, 0), k = phoneKey(c.phone ?? ""), wa = k.length === 9 ? `221${k}` : k; const m = `Bonjour${c.customer_name ? ` ${c.customer_name.split(" ")[0]}` : ""}, votre panier ${brand.name} est toujours disponible (${items.map((i) => i.name).join(", ")}). Souhaitez-vous que nous finalisions la commande ensemble ? ${siteUrl()}`; return (
        <tr key={c.id} className="align-top"><td><ul className="space-y-0.5">{items.map((i, x) => <li key={x}>{i.q} × {i.name}{i.variant && <span className="text-pierre"> · {i.variant}</span>}</li>)}</ul></td><td className="whitespace-nowrap tabular-nums">{formatPrice(total)}</td><td className="text-sm">{fmtDate(c.created_at)}</td><td className="text-sm">{fmtDate(c.updated_at)}</td><td>{c.phone ? <>{c.customer_name}<span className="block text-sm text-pierre">{c.phone}</span></> : <span className="text-pierre">Non renseigné</span>}</td>
          <td><div className="flex flex-col items-start gap-2">{c.recovery === "recovered" ? <Pill tone="ok">Récupéré</Pill> : c.recovery === "contacted" ? <><Pill tone="info">Relancé</Pill><span className="text-sm text-pierre">{fmtDate(c.contacted_at)}</span></> : <Pill tone="neutre">Non relancé</Pill>}{c.contact_consent && c.status === "active" && <><a className="abtn" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${wa}?text=${encodeURIComponent(m)}`}>Écrire sur WhatsApp</a>{c.recovery === "none" && <Act className="text-sm underline underline-offset-4" run={markContacted.bind(null, c.id)}>Noter comme relancé</Act>}</>}</div></td></tr>); })}</T><Pager page={page} pages={Math.ceil(n / N)} total={n} noun="panier" href={(p) => `/admin/commandes/paniers?page=${p}`} /></> : <Empty title="Aucun panier abandonné" text="Un panier apparaît ici une heure après la dernière activité du visiteur, s'il n'a pas commandé." icon="bag" />}</Panel></>
  );
}
