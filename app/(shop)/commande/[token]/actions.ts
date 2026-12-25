"use server";
import { sql } from "@/lib/db";
export async function markPurchase(token: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/.test(String(token))) return false;
  return (await sql`update orders set purchase_tracked = true where token = ${token} and not purchase_tracked and (payment_status = 'paid' or status in ('confirmed','preparing','shipped','delivered')) returning id`).length > 0;
}
