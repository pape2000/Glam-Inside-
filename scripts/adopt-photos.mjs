// Copie dans le stockage de Glam Inside les photos encore hébergées par Ecwid. Rejouable ; un échec ne bloque pas le build.
import postgres from "postgres";
import sharp from "sharp";
import { put } from "@vercel/blob";
const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;
if (!url || !(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)) { console.log("[glam] Base ou stockage absent : copie des photos ignorée."); process.exit(0); }
const sql = postgres(url, { max: 4, prepare: false, ssl: /@?(localhost|127\.0\.0\.1)/.test(url) ? false : "require" });
const todo = await sql`select id, source_url, alt from media where storage_key is null`, failed = []; let i = 0, ok = 0; const end = Date.now() + 10 * 60_000;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (i < todo.length && Date.now() < end) {
    const m = todo[i++];
    try {
      if (!/^https:\/\/d2j6dbq0eux0bg\.cloudfront\.net\/images\/83841896\/(products\/\d+\/)?[\w.-]+$/.test(m.source_url)) throw new Error("adresse non autorisée");
      const r = await fetch(m.source_url, { redirect: "error", signal: AbortSignal.timeout(20000) });
      if (!r.ok || !/^image\//.test(r.headers.get("content-type") ?? "")) throw new Error(`réponse ${r.status}`);
      const { data, info } = await sharp(Buffer.from(await r.arrayBuffer()), { limitInputPixels: 60_000_000 }).rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
      const key = `original/${m.id}.webp`;
      await put(key, data, { access: "private", contentType: "image/webp", allowOverwrite: true });
      await sql`update media set storage_key = ${key}, width = ${info.width}, height = ${info.height}, bytes = ${data.length}, mime = 'image/webp' where id = ${m.id} and storage_key is null`;
      ok++;
    } catch (e) { failed.push(`${m.alt} (${String(e.message ?? e).slice(0, 80)})`); }
  }
}));
console.log(`[glam] photos : ${ok} copiées, ${todo.length - ok} restantes`); for (const f of failed.slice(0, 20)) console.log("[glam] échec :", f);
await sql.end();
