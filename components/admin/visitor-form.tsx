"use client";
import { useEffect, useState } from "react";
import { saveVisitors } from "@/app/admin/actions/site";
import type { Visitors } from "@/lib/settings";
import { ActionForm, Field, Toggle } from "./client";
import { Info, Panel, Pill } from "./ui";
export function VisitorForm({ v, live }: { v: Visitors; live: number }) {
  const [mode, set] = useState(v.mode), [n, setN] = useState(v.min);
  useEffect(() => { if (mode !== "simulation") return; const t = setInterval(() => setN(v.min + Math.round(Math.random() * (v.max - v.min))), 2500); return () => clearInterval(t); }, [mode, v.min, v.max]);
  const O = (k: Visitors["mode"], l: string, h: string) => <label className="flex flex-1 items-start gap-3 rounded-lg border border-[#cfcac0] px-4 py-3.5 has-checked:border-noir has-checked:ring-1 has-checked:ring-noir"><input type="radio" name="mode" value={k} checked={mode === k} onChange={() => set(k)} className="mt-1 size-4.5 accent-noir" /><span><span className="font-medium">{l}</span><span className="block text-sm text-pierre">{h}</span></span></label>;
  return (
    <ActionForm action={saveVisitors} submit="Enregistrer le compteur"><div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]"><div className="space-y-6">
      <Panel title="Mode"><div className="flex flex-col gap-3 sm:flex-row">{O("real", "Réel", "Les personnes actives depuis moins de deux minutes.")}{O("simulation", "Simulation", "Une valeur fictive, dans les bornes que vous fixez.")}</div><div className="mt-5"><Toggle name="publicDisplay" label="Afficher le compteur sur la boutique" hint="Dans le pied de page." defaultChecked={v.publicDisplay} /></div></Panel>
      <div className={mode === "simulation" ? "" : "hidden"}><Panel title="Réglages de la simulation"><div className="grid gap-5 sm:grid-cols-3"><Field label="Valeur minimale" name="min" inputMode="numeric" required defaultValue={v.min} /><Field label="Valeur maximale" name="max" inputMode="numeric" required defaultValue={v.max} /><Field label="Variation, en secondes" name="interval" inputMode="numeric" required defaultValue={v.interval} /></div><div className="mt-5"><Info>Sur la boutique, la valeur simulée porte la mention « démonstration », pour ne pas tromper vos clients. Elle n&apos;est jamais enregistrée et n&apos;entre dans aucun graphique.</Info></div></Panel></div>
    </div><Panel title="En ce moment"><p className="font-display text-6xl tabular-nums">{live}</p><p className="mt-1 text-pierre">visiteur{live > 1 ? "s" : ""} réellement présent{live > 1 ? "s" : ""}</p>{mode === "simulation" && <div className="mt-7 border-t border-trait pt-5"><Pill tone="attente">Simulation</Pill><p className="mt-3 font-display text-4xl tabular-nums text-pierre">{n}</p><p className="text-sm text-pierre">Exemple de valeur affichée. Ce n&apos;est pas une statistique.</p></div>}</Panel></div></ActionForm>
  );
}
