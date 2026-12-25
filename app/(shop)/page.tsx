import type { Metadata } from "next";
import { RenderSection } from "@/components/shop/sections";
import { getPublishedSections } from "@/lib/shop";
import { getSettings, siteUrl } from "@/lib/settings";
export const revalidate = 300;
export const metadata: Metadata = { alternates: { canonical: "/" } };
export default async function Home() {
  const [sections, s] = await Promise.all([getPublishedSections(), getSettings()]);
  const ld = { "@context": "https://schema.org", "@type": "Store", name: s.brand.name, url: siteUrl(), logo: `${siteUrl()}/brand/logo.png`, telephone: s.contact.phone || undefined, email: s.contact.email || undefined, sameAs: s.socials.map((x) => x.url) };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />{sections.filter((x) => x.enabled).map((x) => <RenderSection key={x.id} s={x} />)}</>;
}
