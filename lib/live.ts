import "server-only";
import { sql } from "./db";
/** Personnes réellement présentes : une page de la boutique ouverte et active depuis moins de deux minutes, sans départ signalé. Une personne avec trois onglets compte une fois ; les robots ne comptent jamais. */
export async function realLive(): Promise<number> { return (await sql`select count(distinct visitor_id)::int n from visits where last_seen > now() - interval '2 minutes' and left_at is null`)[0].n; }
let vu = { at: 0, n: 0 };
/** Même nombre pour tous pendant huit secondes : cent visiteurs n'interrogent la base qu'une fois. */
export async function liveNow() { if (!vu.n || Date.now() - vu.at > 8000) { const n = await realLive(); vu = { at: Date.now(), n }; } return vu.n; }
