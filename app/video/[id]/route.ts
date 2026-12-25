import { sql } from "@/lib/db";
import { get } from "@/lib/media";
// Les navigateurs, Safari en particulier, lisent les vidéos par tranches (en-tête Range).
const SLICE = 2 * 1024 * 1024, memory = new Map<string, { data: Buffer; mime: string }>();
async function load(id: string) {
  const hit = memory.get(id); if (hit) return hit;
  const [v] = await sql`select storage_key, mime from videos where id = ${id}`; if (!v) return null;
  const data = await get(v.storage_key); if (!data) throw new Error(`Vidéo absente du stockage : ${v.storage_key}`);
  if (memory.size >= 3) memory.delete(memory.keys().next().value!);
  const r = { data, mime: v.mime as string }; memory.set(id, r); return r;
}
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Introuvable", { status: 404 });
  const v = await load(id); if (!v) return new Response("Introuvable", { status: 404 });
  const size = v.data.length, base = { "Content-Type": v.mime, "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=31536000, immutable" };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), wanted = m[1] && m[2] ? Number(m[2]) : size - 1, end = Math.min(wanted, size - 1, start + SLICE - 1);
    if (start >= size || end < start) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    return new Response(new Uint8Array(v.data.subarray(start, end + 1)), { status: 206, headers: { ...base, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${size}` } });
  }
  let at = 0;
  const body = new ReadableStream<Uint8Array>({ pull(c) { if (at >= size) return c.close(); c.enqueue(new Uint8Array(v.data.subarray(at, at + 262144))); at += 262144; } });
  return new Response(body, { headers: { ...base, "Content-Length": String(size) } });
}
