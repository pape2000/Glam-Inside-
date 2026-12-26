import type { Metadata } from "next";
import { Checkout } from "@/components/shop/checkout";
import { lireBrouillon } from "@/lib/cart";
import { dbReady } from "@/lib/db";
import { availableProviders } from "@/lib/payments";
import { getSettings } from "@/lib/settings";
export const metadata: Metadata = { title: "Commander", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Page() { const [{ contact }, brouillon] = await Promise.all([getSettings(), dbReady ? lireBrouillon() : null]); return <Checkout brouillon={brouillon} methods={availableProviders().map(({ id, label, hint }) => ({ id, label, hint }))} whatsapp={contact.whatsapp} phone={contact.phone} />; }
