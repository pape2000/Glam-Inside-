import { addItem, getCart, setCode, setQuantity, ShopError } from "@/lib/cart";
import { dbReady, sql } from "@/lib/db";
import { cartId } from "@/lib/cart";

const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const int = (v: unknown) => (Number.isSafeInteger(Number(v)) && v !== null && v !== "" ? Number(v) : null);
export async function GET(req: Request) {
  if (!dbReady) return reply({ error: "La boutique n'est pas encore reliée à sa base de données." }, 503);
  return reply(await getCart(int(new URL(req.url).searchParams.get("zone"))));
}
export async function POST(req: Request) {
  if (!dbReady) return reply({ error: "La boutique n'est pas encore reliée à sa base de données." }, 503);
  if (!req.headers.get("content-type")?.includes("application/json")) return reply({ error: "Requête invalide." }, 415);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return reply({ error: "Requête invalide." }, 400);
  try {
    const q = int(b.quantity), id = int(b.id);
    if (b.action === "add" && id && q && q > 0) await addItem(id, int(b.variantId), Math.min(q, 50));
    else if (b.action === "quantity" && id && q !== null) await setQuantity(id, q);
    else if (b.action === "code") await setCode(typeof b.code === "string" ? b.code : null);
    else if (b.action === "contact" && b.consent === true && typeof b.phone === "string") {
      const c = await cartId();
      if (c) await sql`update carts set phone = ${b.phone.slice(0, 30)}, customer_name = ${String(b.name ?? "").slice(0, 120) || null}, contact_consent = true, updated_at = now() where id = ${c} and status = 'active'`;
    } else if (b.action === "contact") {
      const c = await cartId();
      if (c) await sql`update carts set phone = null, customer_name = null, contact_consent = false where id = ${c} and status = 'active'`;
    } else return reply({ error: "Requête invalide." }, 400);
    return reply(await getCart(int(b.zone)));
  } catch (e) {
    if (e instanceof ShopError) return reply({ error: e.message, cart: await getCart() }, 409);
    console.error("[panier]", e); return reply({ error: "Une erreur est survenue. Réessayez dans un instant." }, 500);
  }
}
