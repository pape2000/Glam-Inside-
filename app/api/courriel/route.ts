import { dbReady } from "@/lib/db";
import { commandeDe, rendre, reserver } from "@/lib/notify";
import { limited } from "@/lib/rate-limit";
const sans = { headers: { "Cache-Control": "no-store" } };
/** Page de confirmation : le client ne peut agir que sur sa propre commande, connue par son jeton secret. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null, token = String(b?.token ?? "");
  if (!dbReady || !/^[0-9a-f-]{36}$/.test(token)) return Response.json({}, { status: 400 });
  if (await limited(req, "courriel", 90, 600)) return Response.json({}, { status: 429 });
  if (b?.ticket === undefined) return Response.json(await reserver({ token }), sans);
  const id = await commandeDe(token); if (id) await rendre(id, String(b.ticket).slice(0, 40), b.ok === true, String(b.error ?? "").slice(0, 300), b.doute === true, b.probable === true);
  return Response.json({}, sans);
}
