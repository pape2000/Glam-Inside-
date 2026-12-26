import { currentAdmin } from "@/lib/auth";
import { rendre, reserver } from "@/lib/notify";
const sans = { headers: { "Cache-Control": "private, no-store" } };
/** Relais du gestionnaire : remet les e-mails que la page du client n'a pas pu envoyer. */
export async function POST(req: Request) {
  if (!(await currentAdmin())) return Response.json({}, { status: 401 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null, id = Number(b?.id);
  if (b?.ticket === undefined) return Response.json(await reserver(Number.isSafeInteger(id) && id > 0 ? { id } : "suivante"), sans);
  if (Number.isSafeInteger(id)) await rendre(id, String(b.ticket).slice(0, 40), b.ok === true, String(b.error ?? "").slice(0, 300), b.doute === true, b.probable === true);
  return Response.json({}, sans);
}
