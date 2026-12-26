import "server-only";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { del as blobDel, get as blobGet, put as blobPut } from "@vercel/blob";
import sharp from "sharp";
import { sql } from "./db";
import { analyse, square, type Frame } from "./frame";

export const WIDTHS = [320, 640, 1080, 1600] as const;
const REMOTE = /^https:\/\/d2j6dbq0eux0bg\.cloudfront\.net\/images\/83841896\/(products\/\d+\/)?[\w.-]+$/; // seules les photos de la boutique Ecwid
const MAX = 12 * 1024 * 1024, BUCKET = "glam-media";
const supa = () => (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? { url: process.env.SUPABASE_URL.replace(/\/$/, ""), key: process.env.SUPABASE_SERVICE_ROLE_KEY } : null);
const dir = () => process.env.MEDIA_DIR || null;
// Trois stockages possibles, par priorité : Supabase Storage, Vercel Blob, dossier local (développement).
const blob = () => !supa() && !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
export const storageReady = () => !!(blob() || supa() || dir());
const auth = (key: string) => ({ apikey: key, ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }) });

export async function put(key: string, data: Buffer, mime: string) {
  if (blob()) { await blobPut(key, data, { access: "private", contentType: mime, allowOverwrite: true, abortSignal: AbortSignal.timeout(50000) }); return; }
  const s = supa();
  if (s) {
    const r = await fetch(`${s.url}/storage/v1/object/${BUCKET}/${key}`, { method: "POST", headers: { ...auth(s.key), "Content-Type": mime, "x-upsert": "true", "Cache-Control": "max-age=31536000" }, body: new Uint8Array(data), signal: AbortSignal.timeout(50000) });
    if (!r.ok) throw new Error(`Stockage : réponse ${r.status}`);
  } else if (dir()) { const f = path.join(/*turbopackIgnore: true*/ dir()!, key); await mkdir(path.dirname(f), { recursive: true }); await writeFile(f, data); }
  else throw new Error("Le stockage des images n'est pas configuré.");
}
export async function get(key: string): Promise<Buffer | null> {
  if (blob()) { const r = await blobGet(key, { access: "private" }); return r?.stream ? Buffer.from(await new Response(r.stream).arrayBuffer()) : null; }
  const s = supa();
  if (s) {
    const r = await fetch(`${s.url}/storage/v1/object/${BUCKET}/${key}`, { headers: auth(s.key), cache: "no-store", signal: AbortSignal.timeout(30000) });
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  }
  return dir() ? readFile(path.join(/*turbopackIgnore: true*/ dir()!, key)).catch(() => null) : null;
}
/** Une tranche seulement, transmise au fil de l'eau : la première image d'une vidéo n'attend plus le fichier entier. */
export async function getRange(key: string, start: number, end: number): Promise<ReadableStream<Uint8Array> | null> {
  if (blob()) { const r = await blobGet(key, { access: "private", headers: { Range: `bytes=${start}-${end}` } }); return r?.stream && Number(r.headers.get("content-length")) === end - start + 1 ? r.stream : null; }
  return null;
}
export async function drop(key: string) {
  if (blob()) { await blobDel(key).catch(() => {}); return; }
  const s = supa();
  if (s) await fetch(`${s.url}/storage/v1/object/${BUCKET}/${key}`, { method: "DELETE", headers: auth(s.key) }).catch(() => {});
  else if (dir()) await unlink(path.join(/*turbopackIgnore: true*/ dir()!, key)).catch(() => {});
}

/** Réencode l'original : retire les métadonnées, applique l'orientation, borne la taille. */
async function master(input: Buffer) {
  const img = sharp(input, { limitInputPixels: 60_000_000, failOn: "error" }).rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true });
  return img.webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
}
export async function storeUpload(input: Buffer, alt: string): Promise<string> {
  if (!storageReady()) throw new Error("Le stockage des images n'est pas configuré.");
  if (input.length > MAX) throw new Error("Image trop lourde (12 Mo au maximum).");
  const { data, info } = await master(input).catch(() => { throw new Error("Ce fichier n'est pas une image lisible (JPEG, PNG, WebP ou AVIF)."); });
  const id = crypto.randomUUID(), storage_key = `original/${id}.webp`;
  await put(storage_key, data, "image/webp");
  await sql`insert into media ${sql({ id, storage_key, width: info.width, height: info.height, bytes: data.length, mime: "image/webp", alt, frame: sql.json((await analyse(data)) as never) })}`;
  return id;
}
async function fetchRemote(url: string): Promise<Buffer | null> {
  if (!REMOTE.test(url)) return null;
  const r = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!r?.ok || !/^image\//.test(r.headers.get("content-type") ?? "")) return null;
  const b = Buffer.from(await r.arrayBuffer());
  return b.length <= MAX ? b : null;
}
/** Rapatrie dans le stockage Glam Inside une photo encore hébergée chez Ecwid. */
export async function adopt(id: string): Promise<Buffer | null> {
  const [m] = await sql`select storage_key, source_url from media where id = ${id}`;
  if (!m) return null;
  if (m.storage_key) { const b = await get(m.storage_key); if (!b) throw new Error(`Fichier absent du stockage : ${m.storage_key}`); return b; }
  const raw = await fetchRemote(m.source_url); if (!raw) throw new Error("Photo indisponible chez Ecwid");
  const { data, info } = await master(raw);
  if (storageReady()) {
    const key = `original/${id}.webp`;
    await put(key, data, "image/webp");
    await sql`update media set storage_key = ${key}, width = ${info.width}, height = ${info.height}, bytes = ${data.length}, mime = 'image/webp' where id = ${id}`;
  }
  return data;
}
/** Largeurs simples, ou « c640 » pour le rendu carré, cadré sur le produit. */
export async function rendition(id: string, width: number, framed = false): Promise<Buffer | null> {
  const src = await adopt(id); if (!src) return null;
  const quality = width <= 640 ? 78 : 82;
  if (!framed) return sharp(src).resize({ width, withoutEnlargement: true }).webp({ quality, effort: 4 }).toBuffer();
  const [m] = await sql`select frame from media where id = ${id}`; let f = m?.frame as Frame | null;
  if (!f) { f = await analyse(src); await sql`update media set frame = ${sql.json(f as never)} where id = ${id}`; }
  return square(src, f, width, quality);
}
export async function removeMediaIfUnused(id: string) {
  const [m] = await sql`delete from media m where id = ${id}
    and not exists (select 1 from product_images where media_id = m.id) and not exists (select 1 from categories where image_id = m.id)
    and not exists (select 1 from order_items where media_id = m.id)
    and not exists (select 1 from sections where content::text like '%' || m.id || '%')
    and not exists (select 1 from (select snapshot from section_publications order by id desc limit 1) s where snapshot::text like '%' || m.id || '%')
    and not exists (select 1 from settings where value::text like '%' || m.id || '%') returning storage_key`;
  if (m?.storage_key) await drop(m.storage_key);
}
