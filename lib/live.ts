import "server-only";
import { sql } from "./db";
import type { Visitors } from "./settings";
export async function realLive(): Promise<number> { return (await sql`select count(distinct visitor_id)::int n from visits where last_seen > now() - interval '2 minutes'`)[0].n; }
/** La valeur simulée n'est jamais enregistrée : elle ne peut donc pas entrer dans les statistiques. */
export function simulated(v: Pick<Visitors, "min" | "max" | "interval">, now = Date.now()) {
  const step = Math.floor(now / 1000 / Math.max(5, v.interval)), noise = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
  return v.min + Math.round((v.max - v.min) * (noise(step) * 0.4 + noise(Math.floor(step / 6)) * 0.6));
}
export const liveCount = async (v: Visitors) => (v.mode === "simulation" ? { count: simulated(v), simulated: true } : { count: await realLive(), simulated: false });
