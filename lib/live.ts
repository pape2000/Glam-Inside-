import "server-only";
import { sql } from "./db";
export async function realLive(): Promise<number> { return (await sql`select count(distinct visitor_id)::int n from visits where last_seen > now() - interval '2 minutes'`)[0].n; }
let vu = { at: 0, n: 0 };
/** Même nombre pour tous pendant huit secondes : cent visiteurs n'interrogent la base qu'une fois. */
export async function liveNow() { if (Date.now() - vu.at > 8000) vu = { at: Date.now(), n: await realLive() }; return vu.n; }
