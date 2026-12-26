import sharp from "sharp";
import { rendition } from "@/lib/media";
// Icône d'onglet et d'écran d'accueil : PNG carré tiré de l'image choisie dans Identité de marque. Le PNG est le seul format lu partout.
export const dynamic = "force-static";
export const revalidate = false;
export const generateStaticParams = async () => [];
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, data = /^[0-9a-f-]{36}$/.test(id) ? await rendition(id, 640) : null;
  if (!data) return new Response("Introuvable", { status: 404 });
  const png = await sharp(data).resize(192, 192, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" } });
}
