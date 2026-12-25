import type { Metadata } from "next";
export const metadata: Metadata = { title: { default: "Gestionnaire", template: "%s — Gestionnaire" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default function L({ children }: { children: React.ReactNode }) { return children; }
