"use server";
import { headers } from "next/headers";
import { ShopError } from "@/lib/cart";
import { placeOrder } from "@/lib/orders";
import { limited } from "@/lib/rate-limit";
import { phoneKey } from "@/lib/pricing";
export type CheckoutResult = { error?: string; fields?: Record<string, string>; token?: string; redirect?: string | null };
export async function submitOrder(raw: Record<string, unknown>): Promise<CheckoutResult> {
  const t = (k: string, n: number) => String(raw[k] ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, n);
  const v = { name: t("name", 120), phone: t("phone", 30), address: t("address", 250), city: t("city", 80), district: t("district", 80), instructions: t("instructions", 500), payment: t("payment", 30) };
  const fields: Record<string, string> = {};
  if (v.name.length < 3) fields.name = "Indiquez votre prénom et votre nom.";
  const k = phoneKey(v.phone);
  if (!/^[+\d\s().-]+$/.test(v.phone) || k.length < 9 || k.length > 15) fields.phone = "Indiquez un numéro complet, par exemple 77 123 45 67.";
  if (v.address.length < 3) fields.address = "Indiquez votre adresse ou un repère proche.";
  if (v.city.length < 2) fields.city = "Indiquez votre ville.";
  if (v.district.length < 2) fields.district = "Indiquez votre quartier.";
  if (!Number(raw.zoneId)) fields.zone = "Choisissez votre zone de livraison.";
  if (Object.keys(fields).length) return { fields, error: "Vérifiez les champs signalés." };
  if (await limited({ headers: await headers() }, "commande", 10, 600)) return { error: "Trop de tentatives. Réessayez dans quelques minutes." };
  const visit = t("visit", 36);
  try { return await placeOrder({ ...v, zoneId: Number(raw.zoneId), expectedTotal: Number(raw.total), visitId: /^[0-9a-f-]{36}$/.test(visit) ? visit : undefined }); }
  catch (e) { if (e instanceof ShopError) return { error: e.message }; console.error("[commande]", e); return { error: "La commande n'a pas pu être enregistrée. Rien n'a été débité. Réessayez dans un instant." }; }
}
