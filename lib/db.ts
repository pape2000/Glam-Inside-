import "server-only";
import postgres from "postgres";

const url = process.env.POSTGRES_URL ?? process.env.DATABASE_URL ?? "";
export const dbReady = url !== "";
const g = globalThis as unknown as { __sql?: postgres.Sql };
const local = /@?(localhost|127\.0\.0\.1)/.test(url);

/** Connexion unique par instance. prepare:false est requis par le pooler Supabase en mode transaction. */
export const sql: postgres.Sql = (g.__sql ??= postgres(url || "postgres://non-configure.invalid/db", {
  prepare: false, max: 5, idle_timeout: 20, connect_timeout: 10, ssl: !url || local ? false : "require",
  types: { bigint: { to: 20, from: [20], serialize: String, parse: Number } },
}) as unknown as postgres.Sql);
export type Tx = postgres.TransactionSql;
