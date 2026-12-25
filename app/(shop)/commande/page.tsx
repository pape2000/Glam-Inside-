import type { Metadata } from "next";
import { Checkout } from "@/components/shop/checkout";
import { availableProviders } from "@/lib/payments";
import { getSettings } from "@/lib/settings";
export const metadata: Metadata = { title: "Commander", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Page() { const { contact } = await getSettings(); return <Checkout methods={availableProviders().map(({ id, label, hint }) => ({ id, label, hint }))} whatsapp={contact.whatsapp} phone={contact.phone} />; }
