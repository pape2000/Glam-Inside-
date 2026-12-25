import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { dbReady, sql } from "./db";
import { clearLimit, limited } from "./rate-limit";

const COOKIE = "gi_admin", DAYS = 7, IDLE_HOURS = 48, N = 32768;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const derive = (pw: string, salt: Buffer) => new Promise<Buffer>((ok, ko) => scrypt(pw.normalize("NFKC"), salt, 64, { N, r: 8, p: 1, maxmem: 96 * 1024 * 1024 }, (e, k) => (e ? ko(e) : ok(k))));
export async function hashPassword(pw: string) { const salt = randomBytes(16); return `scrypt$${N}$${salt.toString("base64")}$${(await derive(pw, salt)).toString("base64")}`; }
async function verifyPassword(pw: string, stored: string) {
  const [, , salt, key] = stored.split("$"), k = Buffer.from(key, "base64");
  return timingSafeEqual(k, await derive(pw, Buffer.from(salt, "base64")));
}
/** Le code se saisit sans se soucier des majuscules, des espaces ni des tirets. */
export const normalizeCode = (c: string) => c.normalize("NFKC").replace(/[\s\-–—.]+/g, "").toUpperCase().slice(0, 128);
export function codeProblem(raw: string): string | null {
  const c = normalizeCode(raw);
  if (c.length < 10) return "Le code doit contenir au moins 10 lettres ou chiffres.";
  if (raw.length > 100) return "Ce code est trop long.";
  if (new Set(c).size < 6) return "Ce code répète trop les mêmes caractères.";
  if (/GLAMINSIDE|MOTDEPASSE|PASSWORD|AZERTYUIOP|QWERTYUIOP/.test(c) || "0123456789012345678909876543210987654321".includes(c) || "ABCDEFGHIJKLMNOPQRSTUVWXYZ".includes(c)) return "Ce code est trop facile à deviner.";
  if (/^\d+$/.test(c) && c.length < 12) return "Un code composé uniquement de chiffres doit en contenir au moins 12.";
  return null;
}

export async function client() {
  const h = await headers();
  return { ip: (h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "").trim().slice(0, 60), ua: (h.get("user-agent") ?? "").slice(0, 300) };
}
export async function logSecurity(kind: string, success: boolean, email = "", detail = "") {
  const { ip, ua } = await client();
  await sql`insert into security_events ${sql({ kind, success, email: email.slice(0, 200), ip, user_agent: ua, detail })}`;
}
async function openSession(userId: string) {
  const token = randomBytes(32).toString("base64url"), { ip, ua } = await client();
  const expires = new Date(Date.now() + DAYS * 864e5);
  await sql`insert into admin_sessions ${sql({ user_id: userId, token_hash: sha(token), ip, user_agent: ua, expires_at: expires })}`;
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.ALLOW_INSECURE_COOKIES, path: "/admin", expires });
}

export type Admin = { id: string; email: string; name: string; sessionId: string };
export const currentAdmin = cache(async (): Promise<Admin | null> => {
  if (!dbReady) return null;
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const [r] = await sql`select u.id, u.email, u.name, s.id sid, s.last_seen from admin_sessions s join admin_users u on u.id = s.user_id
    where s.token_hash = ${sha(t)} and s.revoked_at is null and s.expires_at > now() and s.last_seen > now() - make_interval(hours => ${IDLE_HOURS})`;
  if (!r) return null;
  if (Date.now() - r.last_seen.getTime() > 60_000) await sql`update admin_sessions set last_seen = now() where id = ${r.sid}`;
  return { id: r.id, email: r.email, name: r.name, sessionId: r.sid };
});
/** À appeler en tête de CHAQUE page et action du gestionnaire. */
export async function requireAdmin(): Promise<Admin> { return (await currentAdmin()) ?? redirect("/admin/login"); }

const owner = async () => (await sql`select id, password_hash from admin_users order by created_at limit 1`)[0];
export async function login(code: string): Promise<string | null> {
  // Compteurs atomiques : par adresse, puis pour l'ensemble du gestionnaire.
  const req = { headers: await headers() };
  if ((await limited(req, "connexion", 6, 900)) || (await limited({ headers: new Headers({ "x-real-ip": "tous" }) }, "connexion-globale", 200, 900))) {
    await logSecurity("login_blocked", false, "", "Trop de tentatives"); return "Trop de tentatives. Réessayez dans 15 minutes.";
  }
  const u = await owner();
  if (!u) return "Le gestionnaire n'a pas encore de code d'accès.";
  const ok = await verifyPassword(normalizeCode(code), u.password_hash);
  await logSecurity("login", ok);
  if (!ok) return "Code incorrect.";
  await clearLimit(req, "connexion");
  await openSession(u.id);
  return null;
}
export async function changeCode(admin: Admin, current: string, next: string): Promise<string | null> {
  const [u] = await sql`select password_hash from admin_users where id = ${admin.id}`;
  if (await limited({ headers: await headers() }, "changement-code", 8, 900)) return "Trop de tentatives. Réessayez dans 15 minutes.";
  if (!(await verifyPassword(normalizeCode(current), u.password_hash))) { await logSecurity("code", false, "", "Code actuel incorrect"); return "Le code actuel est incorrect."; }
  const weak = codeProblem(next); if (weak) return weak;
  if (normalizeCode(next) === normalizeCode(current)) return "Choisissez un code différent de l'actuel.";
  const h = await hashPassword(normalizeCode(next));
  await sql`update admin_users set password_hash = ${h}, password_changed_at = now() where id = ${admin.id}`;
  await sql`update admin_sessions set revoked_at = now() where user_id = ${admin.id} and id <> ${admin.sessionId} and revoked_at is null`;
  await logSecurity("code", true, "", "Code modifié, autres sessions fermées");
  return null;
}
export async function closeSession() { (await cookies()).delete({ name: COOKIE, path: "/admin" }); }
export async function logActivity(a: Admin, action: string, entity: string, id: string | number = "", detail = "") {
  await sql`insert into activity_log ${sql({ actor: a.name, action, entity, entity_id: String(id), detail: detail.slice(0, 300) })}`;
}
