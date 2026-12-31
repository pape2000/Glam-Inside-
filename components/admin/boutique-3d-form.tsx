"use client";
import { useState } from "react";
import { saveBoutique3D } from "@/app/admin/actions/site";
import { ADRESSE_3D, BOUTIQUE_3D, LIBELLE, type Boutique3D, type Teintes } from "@/lib/boutique-3d";
import { contraste } from "@/lib/presence";
import { ActionForm } from "./client";
import { Panel, Pill } from "./ui";
const ROSES: [string, string, string][] = [["Rose", "#f39ac4", "#0a0a0a"], ["Rose vif", "#c2256f", "#ffffff"], ["Rose poudré", "#f8d3e2", "#0a0a0a"], ["Or", "#d9bf7f", "#0a0a0a"], ["Noir", "#0a0a0a", "#ffffff"]];
const carte = "flex flex-1 items-center gap-3 rounded-lg border border-[#cfcac0] px-4 py-3.5 has-checked:border-noir has-checked:ring-1 has-checked:ring-noir";
export function Boutique3DForm({ v }: { v: Boutique3D }) {
  const [m, set] = useState(v), put = (x: Partial<Boutique3D>) => set((o) => ({ ...o, ...x }));
  const Inter = ({ k, l, h }: { k: "actif" | "maison" | "vitrine" | "ajouter" | "acheter" | "fiche"; l: string; h?: string }) => <label className="flex items-start gap-3.5 py-2"><input type="checkbox" role="switch" name={k} checked={m[k]} onChange={(e) => put({ [k]: e.target.checked })} className="inter mt-0.5" /><span><span className="font-medium">{l}</span>{h && <span className="block text-sm text-pierre">{h}</span>}</span></label>;
  const couleurs = (nom: string, titre: string, c: Teintes, ch: (c: Teintes) => void) => <fieldset><legend className="etiq">{titre}</legend><div className="grid gap-4 sm:grid-cols-2">{([["fond", "Fond"], ["texte", "Texte"]] as const).map(([k, l]) => { const n = nom ? `${nom}${k === "fond" ? "Fond" : "Texte"}` : k; return <div key={k} className="flex items-center gap-3 rounded-lg border border-[#cfcac0] p-1.5 pr-4"><input id={`b3-${n}`} name={n} type="color" value={c[k]} onChange={(e) => ch({ ...c, [k]: e.target.value })} className="h-9 w-14 cursor-pointer rounded border-0 bg-transparent p-0" /><label htmlFor={`b3-${n}`} className="flex-1">{l}</label><span className="text-sm tabular-nums text-pierre">{c[k].toUpperCase()}</span></div>; })}</div>{contraste(c.fond, c.texte) < 4.5 && <p role="status" className="mt-2 text-sm text-alerte">Ces deux couleurs sont trop proches : le texte sera difficile à lire.</p>}</fieldset>;
  const choix = <K extends "style" | "forme">(k: K, titre: string, o: readonly (readonly [Boutique3D[K], string])[]) => <fieldset><legend className="etiq">{titre}</legend><div className="flex flex-col gap-3 sm:flex-row">{o.map(([x, l]) => <label key={x} className={carte}><input type="radio" name={k} value={x} checked={m[k] === x} onChange={() => put({ [k]: x } as Partial<Boutique3D>)} className="size-4.5 flex-none accent-noir" /><span className="font-medium">{l}</span></label>)}</div></fieldset>;
  const ouvrir = <span className="btn btn-3d" data-forme={m.forme} data-style={m.style} style={{ "--b3": m.fond, "--b3t": m.texte } as React.CSSProperties}>{LIBELLE}</span>, eteint = (t: string) => <p className="text-sm opacity-70">{t}</p>;
  const faux = (l: string, c: Teintes) => <span className="grid min-h-12 flex-1 place-items-center rounded px-3 text-center text-sm font-medium" style={{ background: c.fond, color: c.texte }}>{l}</span>;
  return (
    <ActionForm action={saveBoutique3D} submit="Enregistrer la boutique 3D"><div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]"><div className="space-y-6">
      <Panel title="Activation" aside={<Pill tone={v.actif ? "ok" : "neutre"}>{v.actif ? "En ligne" : "Désactivée"}</Pill>}>
        <Inter k="actif" l="Boutique 3D ouverte aux visiteurs" h="Désactivée : son adresse ne répond plus et ses deux accès disparaissent du site." />
        {v.actif && <p className="mt-3 text-sm"><a href={ADRESSE_3D} target="_blank" className="underline underline-offset-4">Ouvrir la boutique 3D</a></p>}</Panel>
      <Panel title="Accès depuis le site"><Inter k="maison" l="Bouton dans « La maison »" h="À côté du bouton qui mène aux produits." /><Inter k="vitrine" l="Section de présentation" h="La section « Boutique 3D » de la page d'accueil. Son texte et son image se modifient dans l'onglet « Page d'accueil »." /></Panel>
      <Panel title="Apparence de « Ouvrir la boutique »"><div className="space-y-6">
        <div className="flex flex-wrap gap-2">{ROSES.map(([l, fond, texte]) => <button key={l} type="button" aria-pressed={m.fond === fond && m.texte === texte} onClick={() => put({ fond, texte })} className="flex min-h-11 items-center gap-2.5 rounded-lg border border-[#cfcac0] px-3 text-sm aria-pressed:border-noir aria-pressed:ring-1 aria-pressed:ring-noir"><span className="size-6 rounded ring-1 ring-noir/15" style={{ background: fond }} />{l}</button>)}</div>
        {couleurs("", "Couleurs", m, (c) => put({ fond: c.fond, texte: c.texte }))}
        {choix("style", "Style", [["plein", "Plein"], ["contour", "Contour"]] as const)}{choix("forme", "Forme", [["signature", "Signature du site"], ["arrondi", "Arrondi"], ["droit", "Angles droits"]] as const)}</div></Panel>
      <Panel title="Boutons des fiches, dans la boutique 3D"><Inter k="ajouter" l="Ajouter au panier" /><Inter k="acheter" l="Acheter maintenant" h="Ajoute l'article au panier, puis ouvre la page de commande du site." /><Inter k="fiche" l="Voir la fiche sur le site" />
        <div className="mt-5 space-y-6">{couleurs("ajout", "Couleurs de « Ajouter au panier » et « Passer la commande »", m.ajout, (ajout) => put({ ajout }))}{couleurs("achat", "Couleurs de « Acheter maintenant »", m.achat, (achat) => put({ achat }))}</div>
        <button type="button" className="mt-6 text-sm underline underline-offset-4" onClick={() => { const { fond, texte, style, forme, ajout, achat } = BOUTIQUE_3D; put({ fond, texte, style, forme, ajout, achat }); }}>Revenir aux couleurs d&apos;origine</button></Panel>
    </div><div className="space-y-6 xl:sticky xl:top-8 xl:self-start"><Panel title="Aperçu"><div className="space-y-3" data-apercu="">
      <div className="grid min-h-32 place-items-center rounded-lg border border-trait bg-white p-5">{m.actif && m.maison ? ouvrir : eteint("Masqué dans « La maison »")}</div>
      <div className="sombre grid min-h-32 place-items-center rounded-lg bg-noir p-5 text-ivoire">{m.actif && m.vitrine ? ouvrir : eteint("Section masquée")}</div>
      <div className="flex gap-2 rounded-lg p-4" style={{ background: "#fff8f4" }}>{m.ajouter && faux("Ajouter au panier", m.ajout)}{m.acheter && faux("Acheter maintenant", m.achat)}</div></div><p className="mt-3 text-sm text-pierre">Le site change dès que vous enregistrez.</p></Panel></div></div></ActionForm>
  );
}
