import type { Metadata } from "next";
import Link from "next/link";
import { Act, Modal, Order } from "@/components/admin/client";
import { TagForm } from "@/components/admin/small-forms";
import { Empty, Head, Panel } from "@/components/admin/ui";
import { Badge, Icon } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { deleteTag, reorder } from "../../actions/catalog";
export const metadata: Metadata = { title: "Étiquettes" };
export default async function Page() {
  await requireAdmin(); const rows = await sql`select t.*, coalesce((select array_agg(product_id order by product_id) from product_tags where tag_id = t.id), '{}') products from tags t order by position, id`;
  return <><Head title="Étiquettes" text="Elles s'affichent sur les cartes produits et servent de filtre, indépendamment des catégories."><Modal className="abtn abtn-p" title="Nouvelle étiquette" trigger={<><Icon name="plus" className="size-4" />Créer une étiquette</>}><TagForm products={[]} /></Modal></Head>
    <Panel>{rows.length ? <ul className="divide-y divide-trait">{rows.map((t, i) => <li key={t.id} className="flex flex-wrap items-center gap-4 py-3"><span className="w-40"><Badge tone={t.tone}>{t.name}</Badge></span><span className="flex-1 text-pierre">{t.products.length} produit{t.products.length > 1 ? "s" : ""}</span><span className="flex items-center"><Order ids={rows.map((x) => x.id)} index={i} run={reorder.bind(null, "tags") as never} />{t.products.length > 0 && <Link className="aicon" href={`/recherche?etiquette=${t.slug}`} target="_blank" aria-label={`Voir les produits ${t.name}`} title="Voir dans la boutique"><Icon name="eye" /></Link>}<Modal className="aicon" label={`Modifier ${t.name}`} title="Modifier l'étiquette" trigger={<Icon name="edit" />}><TagForm t={{ id: t.id, name: t.name, tone: t.tone }} products={t.products.map(Number)} /></Modal><Act className="aicon" label={`Supprimer ${t.name}`} run={deleteTag.bind(null, t.id)} title={`Supprimer « ${t.name} » ?`} confirm="Elle disparaît des produits associés."><Icon name="trash" /></Act></span></li>)}</ul> : <Empty title="Aucune étiquette" text="Créez « Nouveau » ou « Coup de cœur » pour guider le regard." icon="tag" />}</Panel></>;
}
