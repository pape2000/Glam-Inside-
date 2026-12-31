import "server-only";
import { unstable_cache } from "next/cache";
import { cleanCover, NO_COVER, type Cover } from "./cover";
import { dbReady, relire, sql } from "./db";
import { cleanPresence, PRESENCE, type Presence } from "./presence";
import { cleanPlacements, type Placements } from "./classement";
import { BOUTIQUE_3D, cleanBoutique3D, type Boutique3D } from "./boutique-3d";
import { cleanMotion, MOTION, type Motion } from "./motion";

export type Brand = { name: string; slogan: string; logo: string | null; mark: string | null; favicon: string | null; announcement: string; about: string };
export type Contact = { phone: string; whatsapp: string; email: string; address: string };
export type Visitors = Presence;
export type InfoPage = { title: string; body: string };
export type Social = { id: number; name: string; icon: string; url: string; active: boolean; position: number };
export type Pixel = { provider: string; pixel_id: string; events: string[] };
export type SiteSettings = { brand: Brand; contact: Contact; visitors: Visitors; cover: Cover; motion: Motion; boutique3d: Boutique3D; placements: Placements; pages: Record<string, InfoPage>; socials: Social[]; pixels: Pixel[] };

export const FALLBACK: SiteSettings = {
  brand: { name: "Glam’Inside", slogan: "Parfumerie & accessoires", logo: null, mark: null, favicon: null, announcement: "", about: "" },
  contact: { phone: "", whatsapp: "", email: "", address: "" },
  visitors: PRESENCE, cover: NO_COVER, motion: MOTION, boutique3d: BOUTIQUE_3D, placements: {}, pages: {}, socials: [], pixels: [],
};
export async function readSettings(): Promise<SiteSettings> {
  if (!dbReady) return FALLBACK;
  const [rows, socials, pixels] = await Promise.all([
    sql`select key, value from settings`,
    sql<Social[]>`select id, name, icon, url, active, position from social_links where active order by position, id`,
    sql<Pixel[]>`select provider, pixel_id, events from pixels where active`,
  ]);
  const o = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { brand: { ...FALLBACK.brand, ...o.brand }, contact: { ...FALLBACK.contact, ...o.contact }, visitors: cleanPresence(o.visitors), cover: cleanCover(o.cover), motion: cleanMotion(o.motion), boutique3d: cleanBoutique3D(o.boutique3d), placements: cleanPlacements(o.placements), pages: o.pages ?? {}, socials: [...socials], pixels: [...pixels] };
}
/** Le cache de Vercel survit aux déploiements : l'identifiant du déploiement dans la clé évite d'afficher d'anciennes données après une migration. */
export const release = process.env.VERCEL_DEPLOYMENT_ID ?? "local";
export const getSettings = unstable_cache(() => relire(readSettings), ["settings", release], { tags: ["site"], revalidate: 3600 });
export const siteUrl = () =>
  (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) || "http://localhost:3000").replace(/\/$/, "");
