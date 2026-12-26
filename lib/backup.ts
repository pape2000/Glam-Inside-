import "server-only";
import { createHash } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { sql } from "./db";
import { drop, get, put, storageReady } from "./media";
// Ni sessions, ni compteurs d'essais, ni code d'accès : une sauvegarde téléchargée ne permet pas d'entrer dans le gestionnaire.
const HORS = ["glam_migrations", "admin_sessions", "admin_users", "rate_limits", "backups"];
const GARDER = 30, sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
export type Backup = { id: number; created_at: Date; kind: "auto" | "manuelle"; bytes: number; tables: number; rows: number; verified: boolean };

/** Copie complète des données, dans un seul instantané, vers le stockage privé. Le fichier est relu et comparé avant d'être annoncé. */
export async function sauvegarder(kind: "auto" | "manuelle"): Promise<Backup> {
  if (!storageReady()) throw new Error("Le stockage n'est pas configuré.");
  const parts: string[] = []; let rows = 0;
  const { tables, migrations } = await sql.begin("isolation level repeatable read read only", async (tx) => {
    const tables = (await tx`select tablename t from pg_tables where schemaname = 'public' and not (tablename = any(${HORS})) order by 1`).map((r) => r.t as string);
    for (const t of tables) { const [r] = await tx`select count(*)::int n, coalesce(jsonb_agg(to_jsonb(x)), '[]')::text j from ${tx(t)} x`; rows += r.n; parts.push(`${JSON.stringify(t)}:${r.j}`); }
    return { tables, migrations: (await tx`select name from glam_migrations order by 1`).map((r) => r.name as string) };
  });
  const at = new Date(), file = gzipSync(`{"format":"glam-inside/1","at":"${at.toISOString()}","migrations":${JSON.stringify(migrations)},"tables":{${parts.join(",")}}}`, { level: 9 });
  const key = `sauvegardes/${at.toISOString().slice(0, 19).replace(/\D/g, "")}-${crypto.randomUUID()}.json.gz`, print = sha(file);
  await put(key, file, "application/gzip");
  const back = await get(key), ok = !!back && sha(back) === print && !!JSON.parse(gunzipSync(back).toString()).tables;
  if (!ok) { await drop(key); throw new Error("La sauvegarde relue diffère de l'original. Réessayez."); }
  const [b] = await sql<Backup[]>`insert into backups ${sql({ kind, storage_key: key, bytes: file.length, sha256: print, tables: tables.length, rows, verified: true })} returning id, created_at, kind, bytes, tables, rows, verified`;
  // Seules les sauvegardes automatiques les plus anciennes sont remplacées. Les manuelles restent.
  for (const o of await sql`delete from backups where id in (select id from backups where kind = 'auto' order by id desc offset ${GARDER}) returning storage_key`) await drop(o.storage_key);
  return b;
}
export async function lireSauvegarde(id: number) {
  const [b] = await sql`select storage_key, sha256, created_at from backups where id = ${id}`; if (!b) return null;
  const data = await get(b.storage_key); return data && sha(data) === b.sha256 ? { data, at: b.created_at as Date } : null;
}
/** État de la base. Le temps d'activité est une estimation : Neon garde la base éveillée environ cinq minutes après chaque visite. */
export async function etatBase() {
  const t = performance.now(); await sql`select 1`; const ms = Math.round(performance.now() - t);
  const [[s], [a], list] = await Promise.all([
    sql`select pg_database_size(current_database())::bigint bytes, pg_postmaster_start_time() up, (select count(*)::int from pg_stat_activity where datname = current_database()) conn, current_setting('max_connections')::int max`,
    sql`with x as (select started_at t from visits where started_at > now() - interval '30 days' union select last_seen from visits where last_seen > now() - interval '30 days' union select created_at from analytics_events where created_at > now() - interval '30 days' union select created_at from activity_log where created_at > now() - interval '30 days'),
      g as (select t, lead(t) over (order by t) n from x) select coalesce(sum(extract(epoch from least(coalesce(n - t, interval '5 minutes'), interval '5 minutes'))), 0)::float / 3600 h, coalesce(greatest(1, extract(epoch from now() - min(t)) / 86400), 1)::float d from g`,
    sql<Backup[]>`select id, created_at, kind, bytes, tables, rows, verified from backups order by id desc limit 40`,
  ]);
  return { ms, bytes: s.bytes as number, up: s.up as Date, conn: s.conn as number, max: s.max as number, heures: a.h as number, jours: Math.min(30, a.d as number), list: [...list] };
}
