import type { Metadata } from "next";
import { CartPage } from "@/components/shop/checkout";
import { availableProviders } from "@/lib/payments";
import { getSettings } from "@/lib/settings";
import { getZones } from "@/lib/shop";
export const metadata: Metadata = { title: "Panier", robots: { index: false } };
export default async function Page() {
  const [{ contact }, zones] = await Promise.all([getSettings(), getZones()]), pay = availableProviders();
  // Uniquement des faits vrais aujourd'hui : moyen de paiement actif, zones et numéro enregistrés dans le gestionnaire.
  const facts = [pay.length === 1 && pay[0].id === "cod" ? "Vous payez à la livraison." : "", zones.some((z) => z.onCall) ? "Hors zone tarifée, les frais sont convenus avec vous avant l'envoi." : "", contact.phone ? `Une question ? ${contact.phone}` : ""].filter(Boolean);
  return <CartPage facts={facts} />;
}
