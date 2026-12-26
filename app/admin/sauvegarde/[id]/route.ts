import { currentAdmin, logActivity } from "@/lib/auth";
import { lireSauvegarde } from "@/lib/backup";
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await currentAdmin(); if (!a) return new Response("Session expirée. Reconnectez-vous.", { status: 401 });
  const id = Number((await params).id), b = Number.isSafeInteger(id) ? await lireSauvegarde(id) : null;
  if (!b) return new Response("Sauvegarde introuvable ou altérée.", { status: 404 });
  await logActivity(a, "téléchargement", "sauvegarde", id);
  return new Response(new Uint8Array(b.data), { headers: { "Content-Type": "application/gzip", "Content-Disposition": `attachment; filename="glam-inside-${b.at.toISOString().slice(0, 10)}-${id}.json.gz"`, "Cache-Control": "private, no-store" } });
}
