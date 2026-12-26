import { after } from "next/server";
import { dbReady, sql } from "@/lib/db";
import { sweepMails } from "@/lib/notify";
import { limited } from "@/lib/rate-limit";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, TYPES = ["page_view", "view_product", "add_to_cart", "begin_checkout"];
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp/i;
const done = () => new Response(null, { status: 204 });
/** Mesure d'audience interne : visites réelles seulement, robots exclus, aucune IP conservée. */
export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (!dbReady || !ua || (BOT.test(ua) && !process.env.TRACK_HEADLESS)) return done();
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || !UUID.test(String(b.visit)) || !UUID.test(String(b.visitor))) return done();
  if (await limited(req, "track", 240, 60)) return done();
  if (b.type === "leave") { await sql`update visits set left_at = now() where id = ${String(b.visit)}`; return done(); }
  const path = String(b.path ?? "/").slice(0, 200), ref = String(b.referrer ?? "").slice(0, 120);
  if (path.startsWith("/admin")) return done();
  await sql`insert into visits (id, visitor_id, device, landing, referrer) values (${String(b.visit)}, ${String(b.visitor)}, ${/mobi|android|iphone/i.test(ua) ? "mobile" : "desktop"}, ${path}, ${ref}) on conflict (id) do update set last_seen = now(), left_at = null`;
  if (TYPES.includes(String(b.type))) {
    const pid = Number.isSafeInteger(b.productId) ? (b.productId as number) : null;
    await sql`insert into analytics_events (visit_id, type, path, product_id) values (${String(b.visit)}, ${String(b.type)}, ${path}, (select id from products where id = ${pid}))`;
  }
  after(() => sweepMails());
  return done();
}
