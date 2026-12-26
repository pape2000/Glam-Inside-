import { dbReady } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { liveNow } from "@/lib/live";
const sans = { headers: { "Cache-Control": "no-store" } };
/** Réglages en cours et nombre de personnes réellement présentes. Sans mesure fiable, aucun nombre n'est renvoyé. */
export async function GET() {
  const v = dbReady ? (await getSettings()).visitors : null;
  if (!v?.publicDisplay) return Response.json({ show: false }, sans);
  try { return Response.json({ show: true, reglages: v, count: await liveNow() }, sans); }
  catch (e) { console.error("[présence]", e); return Response.json({ error: "Mesure indisponible." }, { status: 503, ...sans }); }
}
