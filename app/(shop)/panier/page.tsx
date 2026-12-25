import type { Metadata } from "next";
import { CartPage } from "@/components/shop/checkout";
export const metadata: Metadata = { title: "Panier", robots: { index: false } };
export default function Page() { return <CartPage />; }
