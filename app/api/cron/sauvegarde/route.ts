import { timingSafeEqual } from "node:crypto";
import { sauvegarder } from "@/lib/backup";
import { dbReady, sql } from "@/lib/db";
import { oublierCoordonnees } from "@/lib/paniers";
import { sweepMails } from "@/lib/notify";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
/** Sauvegarde quotidienne, appelée par la tâche planifiée de Vercel. Le secret est vérifié à durée constante. */
export async function GET(req: Request) {
  const want = Buffer.from(`Bearer ${process.env.CRON_SECRET ?? ""}`), got = Buffer.from(req.headers.get("authorization") ?? "");
  if (!process.env.CRON_SECRET || want.length !== got.length || !timingSafeEqual(want, got)) return Response.json({ error: "Accès refusé." }, { status: 401 });
  if (!dbReady) return Response.json({ error: "Base non configurée." }, { status: 503 });
  await sweepMails(true); await oublierCoordonnees();
  // Un double appel dans la même heure ne crée pas deux fichiers.
  if ((await sql`select 1 from backups where kind = 'auto' and created_at > now() - interval '1 hour'`).length) return Response.json({ ok: true, deja: true });
  try { const b = await sauvegarder("auto"); return Response.json({ ok: true, lignes: b.rows, octets: b.bytes }); }
  catch (e) { console.error("[sauvegarde]", e); return Response.json({ error: "La sauvegarde a échoué." }, { status: 500 }); }
}
