"use client";
import { useEffect } from "react";
import { markPurchase } from "@/app/(shop)/commande/[token]/actions";
import { track } from "./track";
/** « Achat confirmé » : envoyé une seule fois, après confirmation de la commande ou réception du paiement. */
export function Purchase({ token, id, total }: { token: string; id: number; total: number }) {
  useEffect(() => {
    let n = 0; const t = setInterval(async () => {
      const ready = !!(window as unknown as { __giPixels?: unknown }).__giPixels;
      if (ready) { clearInterval(t); if (await markPurchase(token)) track("purchase", { orderId: id, value: total }); } else if (++n > 10) clearInterval(t);
    }, 500);
    return () => clearInterval(t);
  }, [token, id, total]);
  return null;
}
