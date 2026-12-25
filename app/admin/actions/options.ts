"use server";
import { act, idList, int, json, str, type Result } from "@/lib/action";
import { logActivity } from "@/lib/auth";
import { ShopError } from "@/lib/cart";
import { sql, type Tx } from "@/lib/db";

/** Le nom d'une variante reprend ses valeurs, dans l'ordre des types : « Noir · Petit ». */
async function rename(tx: Tx | typeof sql, ids: number[]) {
  if (ids.length) await tx`update product_variants v set name = n.name from (select x.variant_id, string_agg(o.name, ' · ' order by t.position, t.id) as name from variant_values x join option_values o on o.id = x.value_id join option_types t on t.id = o.type_id where x.variant_id = any(${ids}::bigint[]) group by 1) n where v.id = n.variant_id`;
}
const users = async (values: number[]) => (values.length ? (await sql`select distinct p.name from variant_values x join product_variants v on v.id = x.variant_id join products p on p.id = v.product_id where x.value_id = any(${values}::bigint[]) order by 1`).map((r) => r.name as string) : []);
const blocked = (l: string[]) => `${l.length === 1 ? "Un produit l'utilise" : `${l.length} produits l'utilisent`} : ${l.slice(0, 3).join(", ")}${l.length > 3 ? "…" : ""}. Retirez-la d'abord de ${l.length === 1 ? "sa fiche" : "leurs fiches"}.`;

export const saveOptionType = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const id = int(f, "id", "Type"), name = str(f, "name", 60), display = str(f, "display") === "couleur" ? "couleur" : "texte"; if (!name) throw new ShopError("Donnez un nom à ce type de variante.");
  if (id) await sql`update option_types set name = ${name}, display = ${display} where id = ${id}`;
  else {
    const values = [...new Set(str(f, "values", 1000).split(/[,;\n]/).map((v) => v.trim().slice(0, 60)).filter(Boolean))].slice(0, 40);
    await sql.begin(async (tx) => { const [t] = await tx`insert into option_types (name, display, position) values (${name}, ${display}, (select coalesce(max(position), -1) + 1 from option_types)) returning id`; if (values.length) await tx`insert into option_values ${tx(values.map((v, position) => ({ type_id: t.id, name: v, position })))}`; });
  }
  await logActivity(a, id ? "modification" : "création", "type de variante", id ?? "", name); return "Type de variante enregistré.";
});
export const deleteOptionType = async (id: number): Promise<Result> => act(async (a) => {
  const l = await users((await sql`select id from option_values where type_id = ${Number(id)}`).map((r) => r.id)); if (l.length) throw new ShopError(blocked(l));
  await sql`delete from option_types where id = ${Number(id)}`; await logActivity(a, "suppression", "type de variante", id); return "Type de variante supprimé.";
});
export const saveOptionValue = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const id = int(f, "id", "Valeur"), type_id = int(f, "type_id", "Type", { required: true })!, name = str(f, "name", 60), c = str(f, "color", 7).toLowerCase(), color = /^#[0-9a-f]{6}$/.test(c) ? c : null; if (!name) throw new ShopError("Donnez un nom à cette valeur.");
  if (id) await sql.begin(async (tx) => { await tx`update option_values set name = ${name}, color = ${color} where id = ${id}`; await rename(tx, (await tx`select variant_id from variant_values where value_id = ${id}`).map((r) => r.variant_id)); });
  else await sql`insert into option_values (type_id, name, color, position) values (${type_id}, ${name}, ${color}, (select coalesce(max(position), -1) + 1 from option_values where type_id = ${type_id}))`;
  await logActivity(a, id ? "modification" : "création", "valeur de variante", id ?? "", name); return "Valeur enregistrée.";
});
export const deleteOptionValue = async (id: number): Promise<Result> => act(async (a) => { const l = await users([Number(id)]); if (l.length) throw new ShopError(blocked(l)); await sql`delete from option_values where id = ${Number(id)}`; await logActivity(a, "suppression", "valeur de variante", id); return "Valeur supprimée."; });
export const orderOptionValues = async (ids: number[]): Promise<Result> => act(async () => { await sql`update option_values v set position = o.ord from unnest(${idList(ids)}::bigint[]) with ordinality o(id, ord) where v.id = o.id`; return "Ordre enregistré."; });

/** Associe des valeurs d'un même type à plusieurs produits. Les produits déjà organisés autrement ne sont pas modifiés. */
export const assignOptions = async (_: Result, f: FormData): Promise<Result> => act(async (a) => {
  const type = int(f, "type_id", "Type", { required: true })!, values = idList(json(f, "values", [])), products = idList(json(f, "products", [])), stock = int(f, "stock", "Stock");
  const rows = await sql`select id, name from option_values where type_id = ${type} and id = any(${values}::bigint[]) order by position, id`; if (!rows.length) throw new ShopError("Cochez au moins une valeur."); if (!products.length) throw new ShopError("Choisissez au moins un produit.");
  let done = 0; const skipped: string[] = [];
  await sql.begin(async (tx) => {
    for (const pid of products) {
      const vs = await tx`select v.id, v.position, (select array_agg(x.value_id) from variant_values x where x.variant_id = v.id) vals, (select bool_and(o.type_id = ${type}) from variant_values x join option_values o on o.id = x.value_id where x.variant_id = v.id) same from product_variants v where v.product_id = ${pid}`;
      if (vs.some((v) => !v.same || v.vals.length > 1)) { skipped.push((await tx`select name from products where id = ${pid}`)[0]?.name ?? String(pid)); continue; }
      const has = new Set(vs.flatMap((v) => v.vals.map(Number))); let position = vs.length;
      for (const v of rows) { if (has.has(v.id)) continue; const [n] = await tx`insert into product_variants (product_id, name, stock, position) values (${pid}, ${v.name}, ${stock}, ${position++}) returning id`; await tx`insert into variant_values values (${n.id}, ${v.id})`; }
      await tx`update products set updated_at = now() where id = ${pid}`; done++;
    }
  });
  if (!done) throw new ShopError(`Ces produits ont déjà d'autres variantes : ${skipped.slice(0, 3).join(", ")}. Complétez-les depuis leur fiche.`);
  await logActivity(a, "association", "variantes", type, `${done} produits`); return `Variantes associées à ${done} produit${done > 1 ? "s" : ""}.${skipped.length ? ` Non modifiés, car déjà organisés autrement : ${skipped.slice(0, 3).join(", ")}.` : ""}`;
});
