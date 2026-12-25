import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RenderSection } from "@/components/shop/sections";
import { requireAdmin } from "@/lib/auth";
import { sectionType } from "@/lib/section-types";
import { pickProducts } from "@/lib/shop";
export const metadata: Metadata = { title: "Aperçu du modèle" };
/** Rendu réel d'un modèle avant insertion, rempli avec les photos de la boutique. Rien n'est enregistré. */
export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  await requireAdmin(); const t = sectionType((await searchParams).type ?? ""); if (!t) notFound();
  const p = await pickProducts({ limit: 8, onlyAvailable: true }), img = p.map((x) => x.image_id).filter((x) => !!x) as string[], ids = p.map((x) => x.id), lorem = "Votre texte prendra place ici. Deux ou trois phrases suffisent pour donner envie de découvrir la suite.";
  const extra: Record<string, unknown> = { hero: { products: ids.slice(0, 3) }, carousel: { slides: img.slice(0, 2).map((image, i) => ({ image, title: `Vue ${i + 1}`, text: "", button: "Découvrir", link: "/collections" })) }, gallery: { title: "Votre galerie", images: img.slice(0, 6).map((image) => ({ image, caption: "", link: "" })) }, banners: { items: img.slice(0, 2).map((image, i) => ({ image, title: `Bannière ${i + 1}`, link: "/collections" })) }, testimonials: { items: ["premier", "deuxième", "troisième"].map((x) => ({ quote: `Le ${x} avis de vos clients s'affichera ici`, author: "Exemple" })) }, reassurance: { items: [{ title: "Premier engagement", text: "Une précision courte." }, { title: "Deuxième engagement", text: "Une précision courte." }, { title: "Troisième engagement", text: "Une précision courte." }] }, editorial: { products: ids.slice(0, 1), text: lorem, button: "Découvrir", link: "/collections" }, brand: { products: ids.slice(1, 2), text: lorem }, bestsellers: { products: ids.slice(0, 4) }, featured: { products: ids.slice(0, 4) } }[t.type] as Record<string, unknown> ?? {};
  return <main><RenderSection preview s={{ id: "00000000-0000-0000-0000-000000000000", type: t.type, name: t.name, enabled: true, content: { ...t.defaults, ...extra } }} /></main>;
}
