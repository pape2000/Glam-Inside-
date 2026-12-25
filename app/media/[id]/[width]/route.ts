import { rendition, WIDTHS } from "@/lib/media";
// Chaque déclinaison est calculée une seule fois, puis conservée durablement par le cache statique de Vercel.
export const dynamic = "force-static";
export const revalidate = false;
export const generateStaticParams = async () => [];
export async function GET(_: Request, { params }: { params: Promise<{ id: string; width: string }> }) {
  const { id, width } = await params, framed = width.startsWith("c"), w = Number(framed ? width.slice(1) : width);
  if (!/^[0-9a-f-]{36}$/.test(id) || !(WIDTHS as readonly number[]).includes(w)) return new Response("Introuvable", { status: 404 });
  const data = await rendition(id, w, framed);
  // Identifiant inconnu : 404. Une panne de stockage lève une erreur, jamais mise en cache.
  if (!data) return new Response("Introuvable", { status: 404 });
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" } });
}
