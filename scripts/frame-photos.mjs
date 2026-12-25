// Calcule le cadrage des photographies qui n'en ont pas encore. Rejouable, sans effet sur les fichiers.
import postgres from "postgres";
import { analyse } from "../lib/frame.ts";
import { storage } from "./storage.mjs";
const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL, st = storage();
if (!url || !st) { console.log("[glam] Base ou stockage absent : cadrage ignoré."); process.exit(0); }
const sql = postgres(url, { max: 3, prepare: false, ssl: /@?(localhost|127\.0\.0\.1)/.test(url) ? false : "require" });
const todo = await sql`select id, storage_key from media where frame is null and storage_key is not null`; let i = 0, ok = 0, clear = 0; const end = Date.now() + 8 * 60_000;
await Promise.all(Array.from({ length: 8 }, async () => { while (i < todo.length && Date.now() < end) { const m = todo[i++]; try { const b = await st.get(m.storage_key); if (!b) continue; const f = await analyse(b); await sql`update media set frame = ${sql.json(f)} where id = ${m.id}`; ok++; if (f.c) clear++; } catch (e) { console.log("[glam] cadrage impossible :", m.id, String(e.message).slice(0, 80)); } } }));
if (todo.length) console.log(`[glam] cadrage : ${ok} photos sur ${todo.length}, dont ${clear} sur fond clair uni`);
await sql.end();
