// Stockage utilisé par les scripts, mêmes priorités que lib/media.ts : Supabase Storage, Vercel Blob, dossier local.
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { get as blobGet, put as blobPut } from "@vercel/blob";
export const BUCKET = "glam-media";
const head = (key) => ({ apikey: key, ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }) });
export function supabase(url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY) {
  if (!url || !key) return null; const at = (k) => `${url.replace(/\/$/, "")}/storage/v1/object/${BUCKET}/${k}`;
  return {
    name: "Supabase Storage",
    put: async (k, data, mime) => { const r = await fetch(at(k), { method: "POST", headers: { ...head(key), "Content-Type": mime, "x-upsert": "true", "Cache-Control": "max-age=31536000" }, body: data, signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`Supabase Storage : réponse ${r.status}`); },
    get: async (k) => { const r = await fetch(at(k), { headers: head(key), cache: "no-store", signal: AbortSignal.timeout(60000) }); return r.ok ? Buffer.from(await r.arrayBuffer()) : null; },
  };
}
export const blob = () => process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID ? {
  name: "Vercel Blob",
  put: async (k, data, mime) => { await blobPut(k, data, { access: "private", contentType: mime, allowOverwrite: true }); },
  get: async (k) => { const r = await blobGet(k, { access: "private" }); return r?.stream ? Buffer.from(await new Response(r.stream).arrayBuffer()) : null; },
} : null;
export const local = (dir = process.env.MEDIA_DIR) => dir ? {
  name: "dossier local",
  put: async (k, data) => { const f = path.join(dir, k); await mkdir(path.dirname(f), { recursive: true }); await writeFile(f, data); },
  get: (k) => readFile(path.join(dir, k)).catch(() => null),
} : null;
export const storage = () => supabase() ?? blob() ?? local();
