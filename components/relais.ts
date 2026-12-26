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
    const corps = JSON.stringify(j.envoi.corps); let ok = false, error = "", doute = false, parti = false, connu = false; const debut = performance.now(), e = j.envoi;
    // Page quittée ou rafraîchie pendant l'envoi : le navigateur le termine seul, mais la page n'en verra pas la réponse. Surtout ne pas annoncer un échec, qui ferait partir un second e-mail.
    const quitter = () => { if (parti) return; parti = true; if (connu) post(url, { ...qui, id: e.id, ticket: e.ticket, ok, error }).catch(() => {}); else if (performance.now() - debut > 400) post(url, { ...qui, id: e.id, ticket: e.ticket, ok: true, probable: true }).catch(() => {}); };
    addEventListener("pagehide", quitter); addEventListener("beforeunload", quitter);
    try { const r = await fetch(j.envoi.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: corps, keepalive: new Blob([corps]).size < 60000, signal: AbortSignal.timeout(30000) }); ok = r.ok; connu = true; if (!ok) error = `EmailJS ${r.status} : ${(await r.text().catch(() => "")).slice(0, 200)}`; }
    catch (x) { doute = (x as Error).name === "TimeoutError"; error = doute ? "EmailJS n'a pas répondu à temps" : "Connexion à EmailJS impossible depuis le navigateur"; }
    if (!connu) await pause(600); // une page qui se ferme signale parfois l'échec avant sa fermeture
    removeEventListener("pagehide", quitter); removeEventListener("beforeunload", quitter); if (parti) return "rien";
    for (let k = 0; k < 3; k++) { if ((await post(url, { ...qui, id: j.envoi.id, ticket: j.envoi.ticket, ok, error, doute }).catch(() => null))?.ok) break; await pause(800); }
    if (ok) return "envoye"; if (++echecs > 1) return "echec"; await pause(4000);
  }
  return "rien";
}
