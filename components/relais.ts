import type { Relais } from "@/lib/notify";
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const post = (url: string, d: unknown) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d), keepalive: true });
/** Remet à EmailJS le message composé et réservé par le serveur, puis rend compte. « keepalive » : l'envoi se termine même si la page se ferme. */
export async function relayer(url: string, qui: Record<string, unknown>): Promise<"envoye" | "fait" | "rien" | "echec"> {
  let echecs = 0;
  for (let n = 0; n < 16; n++) {
    const r = await post(url, qui).catch(() => null); if (!r?.ok) return "rien";
    const j = (await r.json().catch(() => ({}))) as Relais;
    if (j.attendre) { await pause(1200); continue; }
    if (!j.envoi) return j.fait ? "fait" : "rien";
    const corps = JSON.stringify(j.envoi.corps); let ok = false, error = "", doute = false;
    try { const x = await fetch(j.envoi.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: corps, keepalive: new Blob([corps]).size < 60000, signal: AbortSignal.timeout(30000) }); ok = x.ok; if (!ok) error = `EmailJS ${x.status} : ${(await x.text().catch(() => "")).slice(0, 200)}`; }
    catch (e) { doute = (e as Error).name === "TimeoutError"; error = doute ? "EmailJS n'a pas répondu à temps" : "Connexion à EmailJS impossible depuis le navigateur"; }
    for (let k = 0; k < 3; k++) { if ((await post(url, { ...qui, id: j.envoi.id, ticket: j.envoi.ticket, ok, error, doute }).catch(() => null))?.ok) break; await pause(800); }
    if (ok) return "envoye"; if (++echecs > 1) return "echec"; await pause(4000);
  }
  return "rien";
}
