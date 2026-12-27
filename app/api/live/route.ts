import { dbReady } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { liveNow } from "@/lib/live";
const sans = { headers: { "Cache-Control": "no-store" } };
/** Réglages en cours et, en mode réel seulement, nombre de personnes présentes. En simulation, aucun nombre ne sort d'ici : il est tiré dans le navigateur. */
export async function GET() {
  const v = dbReady ? (await getSettings()).visitors : null;
  if (!v?.publicDisplay) return Response.json({ show: false }, sans);
  if (v.mode === "simulation") return Response.json({ show: true, reglages: v }, sans);
  try { return Response.json({ show: true, reglages: v, count: await liveNow() }, sans); }
  catch (e) { console.error("[présence]", e); return Response.json({ error: "Mesure indisponible." }, { status: 503, ...sans }); }
}
