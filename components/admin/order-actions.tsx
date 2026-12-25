"use client";
import { useRef, useState, useTransition } from "react";
import { deliverOrder } from "@/app/admin/actions/orders";
import { Icon } from "@/components/ui";
import { formatPrice } from "@/lib/pricing";
import type { Result } from "@/lib/action";
import { toast } from "./client";
/** Clôt une commande en une fois : frais convenus si besoin, encaissement si le propriétaire le confirme, puis statut « Livrée ». */
export function DeliverButton({ id, name, total, needsFee, paid, compact }: { id: number; name: string; total: number; needsFee: boolean; paid: boolean; compact?: boolean }) {
  const d = useRef<HTMLDialogElement>(null), [fee, setFee] = useState(""), [cash, setCash] = useState(false), [err, setErr] = useState(""), [busy, start] = useTransition();
  const n = Number(fee.replace(/\s/g, "")), okFee = !needsFee || (fee.trim() !== "" && Number.isSafeInteger(n) && n >= 0), sum = total + (needsFee && okFee ? n : 0);
  const go = () => { if (!okFee) return setErr("Indiquez les frais convenus. Saisissez 0 si la livraison est offerte."); setErr(""); start(async () => { const r = await deliverOrder(id, needsFee ? n : null, cash).catch((): Result => ({ error: "Connexion interrompue. Réessayez." })); if (r.error) setErr(r.error); else { d.current?.close(); toast(r); } }); };
  return (
    <>
      <button type="button" className={compact ? "abtn relative z-10" : "abtn abtn-p !min-h-12 !px-6"} onClick={() => { setErr(""); d.current?.showModal(); }}><Icon name="check" className="size-4" />{compact ? "Livrée" : "Marquer comme livrée"}{compact && <span className="sr-only">, commande n° {id}</span>}</button>
      <dialog ref={d} aria-label={`Commande n° ${id} livrée ?`} className="modal !w-[min(31rem,calc(100vw-1.5rem))] whitespace-normal text-left text-base font-normal text-noir">
        <h2 className="font-display text-2xl">Commande n° {id} livrée ?</h2><p className="mt-2 text-pierre">{name} a bien reçu ses articles. Le statut, l&apos;historique et vos statistiques seront mis à jour.</p>
        {needsFee && <div className="mt-5"><label className="etiq" htmlFor={`fee-${id}`}>Frais de livraison convenus, en FCFA</label><input id={`fee-${id}`} className="champ" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="0 si offerte" /></div>}
        {!paid && <label className="mt-5 flex items-start gap-3.5 rounded-lg border border-trait px-4 py-3.5"><input type="checkbox" className="mt-0.5 size-5 accent-noir" checked={cash} onChange={(e) => setCash(e.target.checked)} /><span><span className="font-medium">J&apos;ai encaissé {formatPrice(sum)}</span><span className="block text-sm text-pierre">Laissez vide si le client n&apos;a pas encore payé.</span></span></label>}
        <p role="alert" className="mt-4 text-sm text-alerte empty:hidden">{err}</p>
        <div className="mt-7 flex justify-end gap-3"><button type="button" className="abtn" onClick={() => d.current?.close()}>Annuler</button><button type="button" className="abtn abtn-p" disabled={busy} onClick={go}>{busy ? "Enregistrement…" : "Oui, elle est livrée"}</button></div>
      </dialog>
    </>
  );
}
export function MoreActions({ children }: { children: React.ReactNode }) {
  return <details className="relative"><summary className="abtn list-none [&::-webkit-details-marker]:hidden">Autres actions<Icon name="down" className="size-4" /></summary><div className="absolute right-0 z-20 mt-2 grid w-72 gap-1.5 rounded-xl border border-trait bg-white p-3 shadow-lg max-sm:left-0 max-sm:right-auto [&_.abtn]:justify-start [&_.abtn]:border-transparent">{children}</div></details>;
}
