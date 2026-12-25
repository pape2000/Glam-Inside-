// Applique les migrations puis le contenu initial. Idempotent. Exécuté à chaque build si une base est configurée.
import { readFileSync, readdirSync } from "node:fs";
import postgres from "postgres";
import { importCatalogue } from "../lib/import-catalogue.ts";
import { seedContent } from "./seed.mjs";

const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL || process.env.DATABASE_URL;
if (!url) {
  if (process.argv.includes("--if-configured")) { console.log("[glam] Aucune base configurée : migrations ignorées."); process.exit(0); }
  console.error("POSTGRES_URL manquante."); process.exit(1);
}
const sql = postgres(url, { max: 1, prepare: false, ssl: /@?(localhost|127\.0\.0\.1)/.test(url) ? false : "require", onnotice: () => {}, types: { bigint: { to: 20, from: [20], serialize: String, parse: Number } } });
try {
  await sql`select pg_advisory_lock(221000)`;
  // Garde-fou : ne jamais migrer une base qui appartient à une autre application.
  const [{ foreign_tables, ours }] = await sql`select count(*)::int as foreign_tables, to_regclass('public.glam_migrations') is not null as ours from pg_tables where schemaname = 'public'`;
  if (!ours && foreign_tables > 0) throw new Error(`Cette base contient déjà ${foreign_tables} table(s) étrangères à Glam Inside. Migration refusée.`);
  await sql`create table if not exists glam_migrations (name text primary key, applied_at timestamptz not null default now())`;
  const done = new Set((await sql`select name from glam_migrations`).map((r) => r.name));
  const dir = new URL("../supabase/migrations/", import.meta.url);
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(f)) continue;
    await sql.begin(async (tx) => { await tx.unsafe(readFileSync(new URL(f, dir), "utf8")); await tx`insert into glam_migrations (name) values (${f})`; });
    console.log("[glam] migration", f);
  }
  const schemaOnly = process.argv.includes("--schema-only"); // utilisé avant la reprise des données d'une autre base
  const [{ n }] = await sql`select count(*)::int as n from import_runs`;
  if (!n && !schemaOnly) {
    const c = JSON.parse(readFileSync(new URL("../data/catalogue.json", import.meta.url), "utf8"));
    const r = await importCatalogue(sql, c.items, { rows: c.rows, issues: c.issues, mode: "skip", source: "Export Ecwid du 25/12/2026" });
    console.log("[glam] catalogue :", r.created, "produits importés");
  }
  if (!schemaOnly) await seedContent(sql);
  await sql`select pg_advisory_unlock(221000)`;
  console.log("[glam] base à jour");
} finally { await sql.end(); }
