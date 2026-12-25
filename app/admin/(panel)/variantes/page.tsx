import type { Metadata } from "next";
import { Act, Modal, Order } from "@/components/admin/client";
import { AssignForm, OptionTypeForm, OptionValueForm } from "@/components/admin/option-forms";
import { Empty, Head, Panel, Pill } from "@/components/admin/ui";
import { Icon } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { reorder } from "../../actions/catalog";
import { deleteOptionType, deleteOptionValue } from "../../actions/options";
export const metadata: Metadata = { title: "Variantes" };
export default async function Page() {
  await requireAdmin();
  const types = await sql`select t.*, coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'color', v.color, 'n', (select count(distinct pv.product_id) from variant_values x join product_variants pv on pv.id = x.variant_id where x.value_id = v.id)) order by v.position, v.id) from option_values v where v.type_id = t.id), '[]') as values,
    (select count(distinct pv.product_id)::int from option_values v join variant_values x on x.value_id = v.id join product_variants pv on pv.id = x.variant_id where v.type_id = t.id) products from option_types t order by t.position, t.id`;
  return <><Head title="Variantes" text="Couleurs, tailles, contenances : créez vos options ici, puis associez-les à vos produits. Chaque variante a son prix, son stock et sa référence."><Modal className="abtn abtn-p" title="Nouveau type de variante" trigger={<><Icon name="plus" className="size-4" />Créer un type</>}><OptionTypeForm /></Modal></Head>
    {types.length ? <div className="space-y-6">{types.map((t, i) => { const vals = t.values as { id: number; name: string; color: string | null; n: number }[]; return (
      <Panel key={t.id} title={t.name} aside={<span className="flex flex-wrap items-center gap-1"><Pill tone={t.products ? "ok" : "neutre"}>{t.products} produit{t.products > 1 ? "s" : ""}</Pill><Order ids={types.map((x) => x.id)} index={i} run={reorder.bind(null, "option_types") as never} /><Modal className="aicon" label={`Modifier ${t.name}`} title="Modifier le type" trigger={<Icon name="edit" />}><OptionTypeForm t={{ id: t.id, name: t.name, display: t.display }} /></Modal><Act className="aicon" label={`Supprimer ${t.name}`} run={deleteOptionType.bind(null, t.id)} title={`Supprimer « ${t.name} » ?`} confirm="Ses valeurs disparaissent aussi. Un type utilisé par un produit ne peut pas être supprimé."><Icon name="trash" /></Act></span>}>
        <ul className="flex flex-wrap gap-2.5">{vals.map((v) => <li key={v.id} className="inline-flex items-center gap-1 rounded-full border border-trait py-0.5 pl-4 pr-1">{t.display === "couleur" && <span className="mr-1.5 size-4 rounded-full ring-1 ring-noir/15" style={{ background: v.color ?? "linear-gradient(135deg,#fff 46%,#c33 46%,#c33 54%,#fff 54%)" }} />}{v.name}<Modal className="aicon !size-9" label={`Modifier ${v.name}`} title="Modifier la valeur" trigger={<Icon name="edit" className="size-4" />}><OptionValueForm type={{ id: t.id, display: t.display }} v={v} /></Modal><Act className="aicon !size-9" label={`Supprimer ${v.name}`} run={deleteOptionValue.bind(null, v.id)} title={`Supprimer « ${v.name} » ?`} confirm={v.n ? `${v.n} produit${v.n > 1 ? "s l'utilisent" : " l'utilise"} : la suppression sera refusée.` : "Cette valeur n'est utilisée par aucun produit."}><Icon name="close" className="size-4" /></Act></li>)}
          <li><Modal className="abtn !rounded-full" title={`Ajouter une valeur à « ${t.name} »`} trigger={<><Icon name="plus" className="size-4" />Ajouter une valeur</>}><OptionValueForm type={{ id: t.id, display: t.display }} /></Modal></li></ul>
        {vals.length > 0 && <div className="mt-6 border-t border-trait pt-5"><Modal title={`Associer « ${t.name} » à des produits`} trigger={<><Icon name="layers" className="size-4" />Associer à des produits</>}><AssignForm type={{ id: t.id, name: t.name }} values={vals.map((v) => ({ id: v.id, label: v.name }))} /></Modal></div>}
      </Panel>); })}</div> : <Panel><Empty title="Aucun type de variante" text="Commencez par « Couleur » ou « Taille », puis ajoutez les valeurs que vous vendez." icon="layers" /></Panel>}</>;
}
