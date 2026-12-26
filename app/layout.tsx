import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { getSettings, siteUrl } from "@/lib/settings";
import "./globals.css";

const sans = localFont({ src: "./fonts/sans.woff2", variable: "--f-sans", weight: "300 700", display: "swap" });
const display = localFont({ src: "./fonts/display.woff2", variable: "--f-display", weight: "400", display: "swap", adjustFontFallback: "Times New Roman" });

export const viewport: Viewport = { themeColor: "#0a0a0a", width: "device-width", initialScale: 1 };
export async function generateMetadata(): Promise<Metadata> {
  const { brand } = await getSettings();
  const description = brand.about || "Parfums, lunettes, montres, sacs et bijoux.";
  return {
    metadataBase: new URL(siteUrl()), applicationName: brand.name, description,
    title: { default: `${brand.name} — ${brand.slogan}`, template: `%s — ${brand.name}` },
    openGraph: { type: "website", locale: "fr_SN", siteName: brand.name, description }, twitter: { card: "summary_large_image" },
    icons: (([url]) => ({ icon: [{ url, type: "image/png", sizes: "192x192" }], apple: url }))([brand.favicon ? `/icone/${brand.favicon}` : "/brand/icon.png"]),
  };
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="fr" className={`${sans.variable} ${display.variable}`}><body>{children}</body></html>;
}
