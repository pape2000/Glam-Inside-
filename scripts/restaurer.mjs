// Remet une sauvegarde dans une base VIDE. La base d'origine n'est jamais touchée : on restaure à côté, on vérifie, puis on change POSTGRES_URL dans Vercel.
//   TARGET_POSTGRES_URL=… node scripts/restaurer.mjs glam-inside-2026-12-26-1.json.gz
// Le code d'accès n'est pas dans la sauvegarde : le redéfinir ensuite avec « npm run admin:code ».
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import postgres from "postgres";
const url = process.env.TARGET_POSTGRES_URL, file = process.argv[2]; if (!url || !file) { console.error("Il faut TARGET_POSTGRES_URL et le fichier de sauvegarde."); process.exit(1); }
const d = JSON.parse(gunzipSync(readFileSync(file)).toString()); if (d.format !== "glam-inside/1") { console.error("Ce fichier n'est pas une sauvegarde Glam Inside."); process.exit(1); }
const q = (s) => `"${s.replace(/"/g, '""')}"`, sql = postgres(url, { max: 1, prepare: false, onnotice: () => {}, ssl: /@?(localhost|127\.0\.0\.1)/.test(url) ? false : "require" });
try {
  const own = await sql`select tablename t from pg_tables where schemaname = 'public'`;
  if (own.length) throw new Error("La base cible n'est pas vide. Rien n'a été modifié.");
  execFileSync("node", [new URL("./migrate.mjs", import.meta.url).pathname, "--schema-only"], { env: { ...process.env, POSTGRES_URL: url, POSTGRES_URL_NON_POOLING: url }, stdio: "inherit" });
  const have = (await sql`select name from glam_migrations`).map((r) => r.name); if (d.migrations.some((m) => !have.includes(m))) throw new Error("La sauvegarde vient d'une version plus récente du site. Utilisez le code correspondant.");
  const names = Object.keys(d.tables), refs = await sql`select conrelid::regclass::text a, confrelid::regclass::text b from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace and conrelid <> confrelid`, order = [];
  while (order.length < names.length) { const next = names.filter((n) => !order.includes(n) && refs.every((r) => r.a !== n || !names.includes(r.b) || order.includes(r.b))); if (!next.length) throw new Error("Relations circulaires."); order.push(...next); }
  await sql.begin(async (tx) => {
    for (const t of [...order].reverse()) await tx.unsafe(`delete from public.${q(t)}`); // seulement les lignes par défaut créées par le schéma, dans cette base neuve
    for (const t of order) {
      const cols = (await tx`select column_name c from information_schema.columns where table_schema = 'public' and table_name = ${t} and is_generated = 'NEVER' order by ordinal_position`).map((c) => c.c).filter((c) => !d.tables[t].length || c in d.tables[t][0]).map(q).join(", ");
      await tx.unsafe(`insert into public.${q(t)} (${cols}) overriding system value select ${cols} from jsonb_populate_recordset(null::public.${q(t)}, $1::text::jsonb)${t === "categories" ? " order by parent_id nulls first, id" : ""}`, [JSON.stringify(d.tables[t])]);
    }
    for (const c of await tx`select table_name t, column_name c, pg_get_serial_sequence(quote_ident(table_name), column_name) s from information_schema.columns where table_schema = 'public' and is_identity = 'YES'`) await tx.unsafe(`select setval('${c.s}', greatest((select coalesce(max(${q(c.c)}), 0) from public.${q(c.t)}), (select last_value from ${c.s})))`);
  });
  let bad = 0; for (const t of order) { const [r] = await sql.unsafe(`select count(*)::int n from public.${q(t)}`); if (r.n !== d.tables[t].length) { bad++; console.log("  DIFFÉRENT", t, d.tables[t].length, r.n); } }
  console.log(bad ? "[restauration] INCOMPLÈTE" : `[restauration] complète : ${order.length} tables, ${Object.values(d.tables).reduce((n, x) => n + x.length, 0)} lignes, sauvegarde du ${d.at}`); if (bad) process.exitCode = 1;
} finally { await sql.end(); }
