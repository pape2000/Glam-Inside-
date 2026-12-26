import type { Metadata } from "next";
import { Act, Modal, Order } from "@/components/admin/client";
import { CategoryForm } from "@/components/admin/small-forms";
import { Empty, Head, Panel, Pill } from "@/components/admin/ui";
import { Icon, src } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getCategories } from "@/lib/shop";
import { deleteCategory, reorder, toggleCategory } from "../../actions/catalog";
export const metadata: Metadata = { title: "Catégories" };
type C = { id: number; parent_id: number | null; name: string; slug: string; description: string; image_id: string | null; active: boolean; n: number };
export default async function Page() {
  await requireAdmin(); const all = await sql<C[]>`select c.id, c.parent_id, c.name, c.slug, c.description, c.image_id, c.active, (select count(*)::int from product_cards p where c.id = any(p.category_ids) and p.status not in ('deleted','archived')) n from categories c order by position, id`;
  const shown = new Map((await getCategories()).flatMap((c) => [c, ...c.children]).map((c) => [Number(c.id), c.image_id]));
  const tops = all.filter((c) => !c.parent_id), parents = tops.map((t) => ({ id: t.id, name: t.name }));
  const Line = ({ c, group, i }: { c: C; group: C[]; i: number }) => (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3"><span className="grid size-14 flex-none place-items-center overflow-hidden rounded-lg bg-ivoire text-pierre">{(c.image_id ?? shown.get(Number(c.id))) ? <img src={src((c.image_id ?? shown.get(Number(c.id)))!, 320, true)} alt="" className="h-full w-full object-cover" /> : <Icon name="folder" />}</span><div className="min-w-40 flex-1"><p className="font-medium">{c.name}</p><p className="text-sm text-pierre">{c.n} produit{c.n > 1 ? "s" : ""}{!c.image_id && shown.get(Number(c.id)) ? " · photo choisie automatiquement" : ""}</p></div>{!c.active ? <Pill tone="neutre">Masquée</Pill> : !c.n && <Pill tone="attente">Vide, non affichée</Pill>}
      <span className="flex items-center"><Order ids={group.map((x) => x.id)} index={i} run={reorder.bind(null, "categories") as never} /><Act className="aicon" label={c.active ? "Masquer" : "Afficher"} run={toggleCategory.bind(null, c.id)}><Icon name="eye" className={c.active ? "size-5" : "size-5 opacity-40"} /></Act><Modal className="aicon" label={`Modifier ${c.name}`} title="Modifier la catégorie" trigger={<Icon name="edit" />}><CategoryForm c={c} parents={parents.filter((p) => p.id !== c.id)} /></Modal><Act className="aicon" label={`Supprimer ${c.name}`} run={deleteCategory.bind(null, c.id)} title={`Supprimer « ${c.name} » ?`} confirm="Ses produits restent dans le catalogue. Ses sous-catégories deviennent des catégories principales."><Icon name="trash" /></Act></span></div>
  );
  return <><Head title="Catégories" text="Le menu et les pages de la boutique suivent cette liste, dans cet ordre."><Modal className="abtn abtn-p" title="Nouvelle catégorie" trigger={<><Icon name="plus" className="size-4" />Créer une catégorie</>}><CategoryForm parents={parents} /></Modal></Head>
    <Panel>{tops.length ? <ul className="divide-y divide-trait">{tops.map((t, i) => { const kids = all.filter((c) => c.parent_id === t.id); return <li key={t.id}><Line c={t} group={tops} i={i} />{kids.length > 0 && <ul className="mb-3 ml-5 border-l-2 border-champagne pl-5">{kids.map((k, j) => <li key={k.id}><Line c={k} group={kids} i={j} /></li>)}</ul>}</li>; })}</ul> : <Empty title="Aucune catégorie" text="Créez votre premier univers pour organiser la boutique." icon="folder" />}</Panel></>;
}
