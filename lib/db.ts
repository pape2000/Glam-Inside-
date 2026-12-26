import "server-only";
import postgres from "postgres";

const url = process.env.POSTGRES_URL ?? process.env.DATABASE_URL ?? "";
export const dbReady = url !== "";
const g = globalThis as unknown as { __sql?: postgres.Sql };
const local = /@?(localhost|127\.0\.0\.1)/.test(url);

/**
 * Connexions à Neon par le répartiteur (pooler), qui exige prepare:false.
 * Vercel fige puis réveille les fonctions : une connexion inactive ou trop ancienne est refermée plutôt que réutilisée morte.
 */
export const sql: postgres.Sql = (g.__sql ??= postgres(url || "postgres://non-configure.invalid/db", {
  prepare: false, max: 3, idle_timeout: 15, max_lifetime: 300, connect_timeout: 12, ssl: !url || local ? false : "require",
  types: { bigint: { to: 20, from: [20], serialize: String, parse: Number } },
}) as unknown as postgres.Sql);
export type Tx = postgres.TransactionSql;

const COUPURE = /^(CONNECT_TIMEOUT|CONNECTION_(CLOSED|ENDED|DESTROYED)|ECONNRESET|ECONNREFUSED|EPIPE|ETIMEDOUT|57P0[13]|53[23]00|08\d{3})$/;
/** Relance une LECTURE quand la base se réveille que la connexion a été coupée ou que la base est saturée. Jamais pour une écriture : elle pourrait être faite deux fois. */
export async function relire<T>(fn: () => Promise<T>, essais = 4): Promise<T> {
  for (let n = 1; ; n++) try { return await fn(); } catch (e) {
    if (n >= essais || !COUPURE.test(String((e as { code?: string }).code ?? ""))) throw e;
    await new Promise((r) => setTimeout(r, 250 * 2 ** (n - 1) * (1 + Math.random())));
  }
}

const enCours = new Map<string, Promise<unknown>>();
/** Une même lecture demandée dix fois au même instant n'interroge la base qu'une fois : les autres attendent son résultat. */
export function partager<T>(cle: string, fn: () => Promise<T>): Promise<T> {
  const p = (enCours.get(cle) as Promise<T> | undefined) ?? relire(fn).finally(() => enCours.delete(cle));
  if (!enCours.has(cle)) enCours.set(cle, p);
  return p;
}
