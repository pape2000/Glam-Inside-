"use client";
import { useState } from "react";
import { assignOptions, saveOptionType, saveOptionValue } from "@/app/admin/actions/options";
import { ActionForm, Area, Checks, Field, ProductPicker } from "./client";
const close = () => document.querySelector<HTMLDialogElement>("dialog.modal[open]")?.close();
export function OptionTypeForm({ t }: { t?: { id: number; name: string; display: string } }) {
  return <ActionForm action={saveOptionType} onDone={close} className="space-y-5"><input type="hidden" name="id" value={t?.id ?? ""} /><Field label="Nom" name="name" required maxLength={60} defaultValue={t?.name} placeholder="Couleur, Taille, Format…" /><Field label="Affichage dans la boutique" name="display"><select id="f-display" name="display" className="champ" defaultValue={t?.display ?? "texte"}><option value="texte">Boutons avec le nom</option><option value="couleur">Pastilles de couleur</option></select></Field>{!t && <Area label="Valeurs" name="values" rows={3} hint="Séparées par des virgules. Exemple : Petit, Moyen, Grand." />}</ActionForm>;
}
export function OptionValueForm({ type, v }: { type: { id: number; display: string }; v?: { id: number; name: string; color: string | null } }) {
  const [c, set] = useState(v?.color ?? "#0a0a0a");
  return <ActionForm action={saveOptionValue} onDone={close} className="space-y-5"><input type="hidden" name="id" value={v?.id ?? ""} /><input type="hidden" name="type_id" value={type.id} /><Field label="Nom" name="name" required maxLength={60} defaultValue={v?.name} hint={v ? "Le nouveau nom s'applique aussitôt à tous les produits concernés." : undefined} />{type.display === "couleur" && <div><label className="etiq" htmlFor="ovc">Couleur de la pastille</label><div className="flex items-center gap-3"><input id="ovc" name="color" type="color" value={c} onChange={(e) => set(e.target.value)} className="h-12 w-20 rounded border border-[#c8c3b9] bg-white p-1" /><span className="text-sm text-pierre">{c}</span></div></div>}</ActionForm>;
}
export function AssignForm({ type, values }: { type: { id: number; name: string }; values: { id: number; label: string }[] }) {
  return <ActionForm action={assignOptions} onDone={close} submit="Associer" className="space-y-5"><input type="hidden" name="type_id" value={type.id} /><ProductPicker name="products" label="Produits" value={[]} /><div><span className="etiq">Valeurs proposées</span><Checks name="values" options={values} value={values.map((v) => v.id)} /></div><Field label="Stock de chaque variante" name="stock" inputMode="numeric" hint="Vide : stock non suivi. Prix, stock et référence se règlent ensuite dans la fiche du produit." /></ActionForm>;
}
