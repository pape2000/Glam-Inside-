import "server-only";
import { createHash } from "node:crypto";
import { sql } from "./db";
/** Fenêtre fixe, partagée entre instances. L'adresse IP est hachée. */
export async function limited(req: { headers: Headers }, name: string, max: number, seconds: number) {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  const key = `${name}:${createHash("sha256").update(ip).digest("hex").slice(0, 24)}`;
  const [r] = await sql`insert into rate_limits (key) values (${key}) on conflict (key) do update set
    hits = case when rate_limits.window_start < now() - make_interval(secs => ${seconds}) then 1 else rate_limits.hits + 1 end,
    window_start = case when rate_limits.window_start < now() - make_interval(secs => ${seconds}) then now() else rate_limits.window_start end returning hits`;
  return r.hits > max;
}
