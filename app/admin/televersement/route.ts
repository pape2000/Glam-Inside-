import { currentAdmin } from "@/lib/auth";
import { put } from "@/lib/media";
export const maxDuration = 60;
const PART = 4 * 1024 * 1024;
/** Reçoit une tranche de vidéo : les fonctions Vercel refusent les envois de plus de 4,5 Mo d'un seul bloc. */
export async function POST(req: Request) {
  if (!(await currentAdmin())) return Response.json({ error: "Session expirée. Reconnectez-vous." }, { status: 401 });
  const origin = req.headers.get("origin"); if (!origin || new URL(origin).host !== req.headers.get("host")) return Response.json({ error: "Origine refusée." }, { status: 403 });
  const u = new URL(req.url), id = u.searchParams.get("id") ?? "", n = Number(u.searchParams.get("n"));
  if (!/^[0-9a-f-]{36}$/.test(id) || !Number.isInteger(n) || n < 0 || n > 15 || Number(req.headers.get("content-length") ?? 0) > PART) return Response.json({ error: "Envoi invalide." }, { status: 400 });
  const data = Buffer.from(await req.arrayBuffer()); if (!data.length || data.length > PART) return Response.json({ error: "Envoi invalide." }, { status: 400 });
  try { await put(`envoi/${id}/${n}`, data, "application/octet-stream"); return Response.json({ ok: true }); }
  catch (e) { console.error("[vidéo]", e); return Response.json({ error: "Le stockage n'a pas répondu. Réessayez." }, { status: 502 }); }
}
