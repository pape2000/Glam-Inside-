import type { MetadataRoute } from "next";
import { dbReady, sql } from "@/lib/db";
import { getCategories } from "@/lib/shop";
import { getSettings, siteUrl } from "@/lib/settings";
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const u = siteUrl(), cats = await getCategories(), { pages } = await getSettings();
  const products = dbReady ? await sql`select slug, updated_at from products where status in ('published','sold_out') order by id` : [];
  return [{ url: u, priority: 1 }, { url: `${u}/collections` }, { url: `${u}/promotions` }, ...cats.flatMap((c) => [c, ...c.children]).map((c) => ({ url: `${u}/collections/${c.slug}` })), ...Object.keys(pages).map((p) => ({ url: `${u}/infos/${p}` })), ...products.map((p) => ({ url: `${u}/produit/${p.slug}`, lastModified: p.updated_at }))];
}
