import { dbReady, sql } from "@/lib/db";
import { limited } from "@/lib/rate-limit";
export async function POST(req: Request) {
  if (!dbReady) return Response.json({ error: "Service indisponible." }, { status: 503 });
  if (await limited(req, "newsletter", 5, 600)) return Response.json({ error: "Trop de tentatives. Réessayez plus tard." }, { status: 429 });
  const email = String(((await req.json().catch(() => ({}))) as { email?: string }).email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) return Response.json({ error: "Vérifiez votre adresse e-mail." }, { status: 400 });
  await sql`insert into newsletter_subscribers (email) values (${email}) on conflict do nothing`;
  return Response.json({ ok: true });
}
