import { dbReady } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { liveNow } from "@/lib/live";
import { simulated } from "@/lib/presence";
const sans = { headers: { "Cache-Control": "no-store" } };
/** Réglages en cours et, en mode réel, nombre de personnes présentes. Une page déjà ouverte suit ainsi chaque enregistrement. */
export async function GET() {
  const v = dbReady ? (await getSettings()).visitors : null;
  if (!v?.publicDisplay) return Response.json({ show: false }, sans);
  const sim = v.mode === "simulation";
  return Response.json({ show: true, reglages: v, simulated: sim, count: sim ? simulated(v) : await liveNow() }, sans);
}
