import { rendition, WIDTHS } from "@/lib/media";
export async function GET(_: Request, { params }: { params: Promise<{ id: string; width: string }> }) {
  const { id, width } = await params, w = Number(width);
  if (!/^[0-9a-f-]{36}$/.test(id) || !(WIDTHS as readonly number[]).includes(w)) return new Response("Introuvable", { status: 404 });
  const data = await rendition(id, w).catch((e) => { console.error("[media]", id, e); return null; });
  if (!data) return new Response("Image indisponible", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" } });
}
