"use client";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui";
import { Panel } from "./ui";
export type V = { id?: number; name: string; price: string | number; stock: string | number; sku: string; active: boolean; values: number[] };
export type OptionType = { id: number; name: string; display: string; values: { id: number; name: string; color: string | null }[] };
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x) => b.includes(x));
/** Le propriétaire coche les options vendues ; les combinaisons se créent seules et gardent prix, stock et référence déjà saisis. */
export function VariantEditor({ types, value, onChange }: { types: OptionType[]; value: V[]; onChange: (v: V[]) => void }) {
  const [picked, setPicked] = useState<number[]>(() => [...new Set(value.flatMap((v) => v.values))]), free = value.filter((v) => !v.values.length);
  const rebuild = (ids: number[]) => {
    setPicked(ids);
    const groups = types.map((t) => t.values.filter((v) => ids.includes(v.id))).filter((g) => g.length);
    const combos = groups.length ? groups.reduce<{ id: number; name: string }[][]>((l, g) => l.flatMap((c) => g.map((v) => [...c, v])), [[]]) : [];
    onChange([...combos.slice(0, 60).map((c): V => { const vs = c.map((x) => x.id), name = c.map((x) => x.name).join(" · "), old = value.find((v) => same(v.values, vs)); return old ? { ...old, name } : { name, price: "", stock: "", sku: "", active: true, values: vs }; }), ...free]);
  };
  const set = (i: number, d: Partial<V>) => onChange(value.map((v, k) => (k === i ? { ...v, ...d } : v)));
  const groups = types.map((t) => t.values.filter((v) => picked.includes(v.id)).length).filter(Boolean), total = groups.length ? groups.reduce((a, b) => a * b, 1) : 0;
  return (
    <Panel title="Variantes" aside={<button type="button" className="abtn" onClick={() => onChange([...value, { name: "", price: "", stock: "", sku: "", active: true, values: [] }])}><Icon name="plus" className="size-4" />Ajouter</button>}>
      <p className="mb-5 text-pierre">Cochez les options proposées sur ce produit : les combinaisons se créent toutes seules. « Ajouter » crée une variante libre. Les options se gèrent dans <Link href="/admin/variantes" className="underline">Variantes</Link>.</p>
      <div className="space-y-4">{types.filter((t) => t.values.length).map((t) => <fieldset key={t.id}><legend className="etiq">{t.name}</legend><div className="flex flex-wrap gap-2">{t.values.map((v) => <label key={v.id} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#cfcac0] px-4 text-[.9375rem] has-checked:border-noir has-checked:bg-noir has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-or"><input type="checkbox" className="sr-only" checked={picked.includes(v.id)} onChange={(e) => rebuild(e.target.checked ? [...picked, v.id] : picked.filter((x) => x !== v.id))} />{t.display === "couleur" && v.color && <span className="size-3.5 rounded-full ring-1 ring-current/30" style={{ background: v.color }} />}{v.name}</label>)}</div></fieldset>)}</div>
      {total > 60 && <p role="alert" className="mt-4 text-sm text-alerte">Ces options donnent {total} combinaisons. Seules les 60 premières sont créées : décochez des valeurs.</p>}
      {value.length > 0 && <ul className="mt-6 divide-y divide-trait border-t border-trait">{value.map((v, i) => <li key={v.id ?? `${v.values.join("-")}n${i}`} className="grid grid-cols-2 items-end gap-3 py-4 sm:grid-cols-[1.5fr_1fr_.8fr_1fr_auto]">
        {v.values.length ? <p className="col-span-2 self-center font-medium sm:col-span-1">{v.name}</p> : <label className="col-span-2 sm:col-span-1"><span className="etiq">Nom</span><input className="champ" value={v.name} placeholder="Noir, 50 ml…" onChange={(e) => set(i, { name: e.target.value })} /></label>}
        <label><span className="etiq">Prix</span><input className="champ" inputMode="numeric" placeholder="Identique" value={v.price} onChange={(e) => set(i, { price: e.target.value })} /></label><label><span className="etiq">Stock</span><input className="champ" inputMode="numeric" placeholder="Non suivi" value={v.stock} onChange={(e) => set(i, { stock: e.target.value })} /></label><label><span className="etiq">Référence</span><input className="champ" value={v.sku} onChange={(e) => set(i, { sku: e.target.value })} /></label>
        <span className="flex items-center"><label className="mr-1 flex min-h-12 items-center gap-2 text-sm"><input type="checkbox" className="inter" role="switch" checked={v.active} onChange={(e) => set(i, { active: e.target.checked })} />En vente</label><button type="button" className="aicon" aria-label={`Retirer la variante ${v.name}`} onClick={() => onChange(value.filter((_, k) => k !== i))}><Icon name="trash" className="size-4" /></button></span></li>)}</ul>}
    </Panel>
  );
}
