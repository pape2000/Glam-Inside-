// Transfère toutes les données et tous les fichiers vers le projet Supabase dédié à Glam Inside.
// La source n'est que lue. La cible doit être vide. Une sauvegarde complète est écrite avant toute copie.
//   SOURCE_POSTGRES_URL=… TARGET_POSTGRES_URL=… BLOB_READ_WRITE_TOKEN=… SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/migrate-to-supabase.mjs
// Relance possible avec --fichiers pour ne reprendre que les fichiers. Retour arrière : remettre les anciennes variables Vercel et redéployer.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import postgres from "postgres";
import { blob, local, supabase } from "./storage.mjs";
const { SOURCE_POSTGRES_URL: S, TARGET_POSTGRES_URL: T } = process.env, from = blob() ?? local(process.env.SOURCE_MEDIA_DIR), to = supabase();
if (!S || !T || S === T || !from || !to) { console.error("Il manque une variable, ou la source et la cible sont identiques."); process.exit(1); }
const open = (u) => postgres(u, { max: 3, prepare: false, onnotice: () => {}, ssl: /@?(localhost|127\.0\.0\.1)/.test(u) ? false : "require" }), src = open(S), dst = open(T), sha = (b) => createHash("sha256").update(b).digest("hex");
const q = (s) => `"${s.replace(/"/g, '""')}"`;
// Ordre des tables : une table suit celles qu'elle référence.
async function order(sql) {
  const names = (await sql`select tablename t from pg_tables where schemaname = 'public' and tablename <> 'glam_migrations' order by 1`).map((r) => r.t);
  const refs = await sql`select conrelid::regclass::text a, confrelid::regclass::text b from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace and conrelid <> confrelid`, out = [];
  while (out.length < names.length) { const next = names.filter((n) => !out.includes(n) && refs.every((r) => r.a !== n || out.includes(r.b))); if (!next.length) throw new Error("Relations circulaires entre tables."); out.push(...next); }
  return out;
}
const columns = (sql, t) => sql`select column_name c, is_identity = 'YES' id from information_schema.columns where table_schema = 'public' and table_name = ${t} and is_generated = 'NEVER' order by ordinal_position`;
// Empreinte d'une table, indépendante de l'ordre des lignes et des colonnes.
const print = async (sql, t) => (await sql.unsafe(`select count(*)::int n, coalesce(md5(string_agg(h, '' order by h)), '') h from (select md5(to_jsonb(x)::text) h from public.${q(t)} x) y`))[0];
try {
  await src`set timezone to 'UTC'`; let bad = 0;
  if (!process.argv.includes("--fichiers")) {
    execFileSync("node", [new URL("./migrate.mjs", import.meta.url).pathname, "--schema-only"], { env: { ...process.env, POSTGRES_URL: T, POSTGRES_URL_NON_POOLING: T }, stdio: "inherit" });
    const a = (await src`select name from glam_migrations order by 1`).map((r) => r.name).join(), b = (await dst`select name from glam_migrations order by 1`).map((r) => r.name).join(); if (a !== b) throw new Error("Les deux bases n'ont pas la même version de schéma. Déployez d'abord la dernière version.");
    const tables = await order(src), dump = {};
    await src.begin("isolation level repeatable read read only", async (s) => { for (const t of tables) dump[t] = (await s.unsafe(`select coalesce(jsonb_agg(to_jsonb(x)), '[]')::text j from public.${q(t)} x`))[0].j; });
    const file = process.env.BACKUP_FILE ?? "sauvegarde-glam-inside.json"; writeFileSync(file, `{${tables.map((t) => `${JSON.stringify(t)}:${dump[t]}`).join(",")}}`, { mode: 0o600 }); console.log("[migration] sauvegarde écrite :", file);
    await dst.begin(async (d) => {
      // Le schéma crée une zone de livraison par défaut : elle est remplacée par celles de la source.
      if (!(await d`select 1 from products limit 1`).length && !(await d`select 1 from orders limit 1`).length) await d`delete from delivery_zones where name = 'Toutes destinations' and on_call and fee = 0`;
      const full = []; for (const t of tables) if ((await d.unsafe(`select 1 from public.${q(t)} limit 1`)).length) full.push(t); if (full.length) throw new Error(`La base cible n'est pas vide (${full.join(", ")}). Rien n'a été modifié.`);
      for (const t of tables) {
        const cols = (await columns(d, t)).map((c) => q(c.c)).join(", "), self = t === "categories" ? " order by parent_id nulls first, id" : "";
        await d.unsafe(`insert into public.${q(t)} (${cols}) overriding system value select ${cols} from jsonb_populate_recordset(null::public.${q(t)}, $1::text::jsonb)${self}`, [dump[t]]);
      }
      for (const r of await d`select pg_get_serial_sequence(quote_ident(table_name), column_name) s from information_schema.columns where table_schema = 'public' and is_identity = 'YES'`) {
        const [v] = await src.unsafe(`select last_value::text v, is_called c from ${r.s}`); await d.unsafe(`select setval('${r.s}', ${v.v}, ${v.c})`);
      }
    });
    for (const t of tables) { const x = await print(src, t), y = await print(dst, t), same = x.n === y.n && x.h === y.h; if (!same) bad++; console.log(same ? "  identique" : "  DIFFÉRENT", t, x.n, y.n); }
  }
  const files = [...(await dst`select storage_key k, mime m from media where storage_key is not null`), ...(await dst`select storage_key k, mime m from videos`), ...(await dst`select storage_key k, 'application/gzip' m from backups`)], lost = []; let i = 0, ok = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (i < files.length) { const f = files[i++]; try { const a = await from.get(f.k); if (!a) throw new Error("absent de la source"); await to.put(f.k, a, f.m); const b = await to.get(f.k); if (!b || sha(a) !== sha(b)) throw new Error("copie différente"); ok++; } catch (e) { lost.push(`${f.k} : ${e.message}`); } } }));
  console.log(`[migration] fichiers identiques : ${ok} sur ${files.length}`); lost.slice(0, 20).forEach((l) => console.log("  échec", l));
  if (bad || lost.length) { console.log("[migration] INCOMPLÈTE : ne basculez pas Vercel."); process.exitCode = 1; } else console.log("[migration] complète et vérifiée.");
} finally { await src.end(); await dst.end(); }
