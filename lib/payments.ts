import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Registre des moyens de paiement. Un moyen n'est proposé que s'il est réellement configuré.
 * Pour en ajouter un (Orange Money, carte bancaire) : écrire un fournisseur, puis une route de notification
 * qui vérifie la signature et appelle confirmPayment(). Aucun autre code ne peut marquer un paiement en ligne comme reçu.
 */
export type Provider = {
  id: string; label: string; hint: string; configured: boolean;
  /** Renvoie l'adresse de paiement, ou null si le règlement a lieu hors ligne. */
  start(o: { orderId: number; token: string; amount: number; baseUrl: string }): Promise<{ redirect: string; ref: string } | null>;
};
export const PROVIDERS: Provider[] = [
  { id: "cod", label: "Paiement à la livraison", hint: "Vous réglez le livreur à la réception.", configured: true, start: async () => null },
  {
    id: "wave", label: "Wave", hint: "Vous êtes redirigé vers Wave pour régler.", configured: !!(process.env.WAVE_API_KEY && process.env.WAVE_WEBHOOK_SECRET),
    async start({ orderId, token, amount, baseUrl }) {
      const r = await fetch("https://api.wave.com/v1/checkout/sessions", {
        method: "POST", signal: AbortSignal.timeout(12000),
        headers: { Authorization: `Bearer ${process.env.WAVE_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": token },
        body: JSON.stringify({ amount: String(amount), currency: "XOF", client_reference: String(orderId), success_url: `${baseUrl}/commande/${token}`, error_url: `${baseUrl}/commande/${token}` }),
      });
      if (!r.ok) throw new Error(`Wave a répondu ${r.status}`);
      const s = (await r.json()) as { id: string; wave_launch_url: string };
      return { redirect: s.wave_launch_url, ref: s.id };
    },
  },
];
export const availableProviders = () => PROVIDERS.filter((p) => p.configured);

export function verifyWaveSignature(header: string | null, body: string, secret: string, now = Date.now()) {
  const parts = (header ?? "").split(",").map((p) => p.split("=") as [string, string]);
  const t = parts.find(([k]) => k === "t")?.[1];
  if (!t || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const expected = createHmac("sha256", secret).update(t + body).digest();
  return parts.filter(([k]) => k === "v1").some(([, v]) => { const b = Buffer.from(v ?? "", "hex"); return b.length === expected.length && timingSafeEqual(b, expected); });
}
