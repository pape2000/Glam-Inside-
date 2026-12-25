import { sql } from "@/lib/db";
import { confirmPayment } from "@/lib/orders";
import { verifyWaveSignature } from "@/lib/payments";
export async function POST(req: Request) {
  const secret = process.env.WAVE_WEBHOOK_SECRET, body = await req.text();
  if (!secret || !verifyWaveSignature(req.headers.get("wave-signature"), body, secret)) return new Response("Signature invalide", { status: 401 });
  const e = JSON.parse(body) as { type: string; data: { id: string; amount: string; currency: string; payment_status: string } };
  if (e.type !== "checkout.session.completed" || e.data.payment_status !== "succeeded" || e.data.currency !== "XOF") return new Response("ok");
  const [p] = await sql`select order_id from payments where provider = 'wave' and provider_ref = ${e.data.id}`;
  if (p) await confirmPayment({ orderId: p.order_id, provider: "wave", amount: Math.round(Number(e.data.amount)), ref: e.data.id, by: "Wave (notification signée)" });
  return new Response("ok");
}
