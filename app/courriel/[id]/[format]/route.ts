import sharp from "sharp";
import { adopt, rendition } from "@/lib/media";
// Images des e-mails : adresses publiques et durables, en JPEG ou PNG, que toutes les messageries savent lire. Calculées une fois, puis conservées par le cache de Vercel.
export const dynamic = "force-static";
export const revalidate = false;
export const generateStaticParams = async () => [];
export async function GET(_: Request, { params }: { params: Promise<{ id: string; format: string }> }) {
  const { id, format } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id) || !["photo.jpg", "logo.png", "monogramme.png"].includes(format)) return new Response("Introuvable", { status: 404 });
  const photo = format === "photo.jpg", raw = photo ? await rendition(id, 640, true) : await adopt(id);
  if (!raw) return new Response("Introuvable", { status: 404 });
  // Monogramme : bords vides retirés pour un cadrage exact, fond transparent.
  if (format === "monogramme.png") return new Response(new Uint8Array(await sharp(raw).trim({ threshold: 20 }).resize({ width: 198, withoutEnlargement: true }).png().toBuffer()), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" } });
  // Le logo est posé sur le noir de l'en-tête : il reste lisible même si la messagerie change les couleurs.
  const data = photo ? await sharp(raw).resize({ width: 480 }).flatten({ background: "#ffffff" }).jpeg({ quality: 84, mozjpeg: true }).toBuffer() : await sharp(raw).resize({ width: 354, withoutEnlargement: true }).flatten({ background: "#0a0a0a" }).png().toBuffer();
  return new Response(new Uint8Array(data), { headers: { "Content-Type": photo ? "image/jpeg" : "image/png", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" } });
}
