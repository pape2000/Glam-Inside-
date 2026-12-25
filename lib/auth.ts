import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { dbReady, sql } from "./db";

const COOKIE = "gi_admin", DAYS = 14, N = 32768;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const derive = (pw: string, salt: Buffer) => new Promise<Buffer>((ok, ko) => scrypt(pw.normalize("NFKC"), salt, 64, { N, r: 8, p: 1, maxmem: 96 * 1024 * 1024 }, (e, k) => (e ? ko(e) : ok(k))));
export async function hashPassword(pw: string) { const salt = randomBytes(16); return `scrypt$${N}$${salt.toString("base64")}$${(await derive(pw, salt)).toString("base64")}`; }
async function verifyPassword(pw: string, stored: string) {
  const [, , salt, key] = stored.split("$"), k = Buffer.from(key, "base64");
  return timingSafeEqual(k, await derive(pw, Buffer.from(salt, "base64")));
}
export const passwordProblem = (pw: string) =>
  pw.length < 12 ? "Le mot de passe doit contenir au moins 12 caractères." : pw.length > 200 ? "Mot de passe trop long." : new Set(pw).size < 6 ? "Choisissez un mot de passe plus varié." : null;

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
    where s.token_hash = ${sha(t)} and s.revoked_at is null and s.expires_at > now()`;
  if (!r) return null;
  if (Date.now() - r.last_seen.getTime() > 60_000) await sql`update admin_sessions set last_seen = now() where id = ${r.sid}`;
  return { id: r.id, email: r.email, name: r.name, sessionId: r.sid };
});
/** À appeler en tête de CHAQUE page et action du gestionnaire. */
export async function requireAdmin(): Promise<Admin> { return (await currentAdmin()) ?? redirect("/admin/login"); }

export async function hasOwner() { return !!(await sql`select 1 from admin_users limit 1`).length; }
const INVALID = "Adresse e-mail ou mot de passe incorrect.";
export async function login(email: string, password: string): Promise<string | null> {
  email = email.trim().toLowerCase().slice(0, 200);
  const { ip } = await client();
  const [{ n }] = await sql`select count(*)::int n from security_events where kind = 'login' and not success and created_at > now() - interval '15 minutes' and (email = ${email} or (ip = ${ip} and ip <> ''))`;
  if (n >= 8) { await logSecurity("login_blocked", false, email, "Trop de tentatives"); return "Trop de tentatives. Réessayez dans 15 minutes."; }
  const [u] = await sql`select id, password_hash from admin_users where email = ${email}`;
  // Même durée de calcul que le compte existe ou non.
  const ok = await verifyPassword(password.slice(0, 200), u?.password_hash ?? `scrypt$${N}$${Buffer.alloc(16).toString("base64")}$${Buffer.alloc(64).toString("base64")}`);
  await logSecurity("login", !!u && ok, email);
  if (!u || !ok) return INVALID;
  await openSession(u.id);
  return null;
}
export async function createOwner(token: string, name: string, email: string, password: string): Promise<string | null> {
  const secret = process.env.SETUP_TOKEN ?? "";
  if (secret.length < 32) return "La variable SETUP_TOKEN n'est pas configurée (32 caractères ou plus).";
  const { ip } = await client();
  const [{ n }] = await sql`select count(*)::int n from security_events where kind = 'setup' and not success and created_at > now() - interval '15 minutes' and ip = ${ip}`;
  if (n >= 5) return "Trop de tentatives. Réessayez dans 15 minutes.";
  if (!timingSafeEqual(Buffer.from(sha(token.trim())), Buffer.from(sha(secret)))) { await logSecurity("setup", false, email, "Jeton invalide"); return "Jeton d'installation incorrect."; }
  email = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Adresse e-mail invalide.";
  const weak = passwordProblem(password); if (weak) return weak;
  const password_hash = await hashPassword(password);
  const id = await sql.begin(async (tx) => {
    await tx`lock table admin_users in exclusive mode`;
    if ((await tx`select 1 from admin_users limit 1`).length) return null;
    const [u] = await tx`insert into admin_users ${tx({ email, name: name.trim().slice(0, 100) || "Propriétaire", password_hash })} returning id`;
    return u.id as string;
  });
  if (!id) return "Le compte propriétaire existe déjà.";
  await logSecurity("setup", true, email, "Compte propriétaire créé");
  await openSession(id);
  return null;
}
export async function changePassword(admin: Admin, current: string, next: string): Promise<string | null> {
  const [u] = await sql`select password_hash from admin_users where id = ${admin.id}`;
  if (!(await verifyPassword(current.slice(0, 200), u.password_hash))) { await logSecurity("password", false, admin.email, "Mot de passe actuel incorrect"); return "Le mot de passe actuel est incorrect."; }
  const weak = passwordProblem(next); if (weak) return weak;
  const h = await hashPassword(next);
  await sql`update admin_users set password_hash = ${h}, password_changed_at = now() where id = ${admin.id}`;
  await sql`update admin_sessions set revoked_at = now() where user_id = ${admin.id} and id <> ${admin.sessionId} and revoked_at is null`;
  await logSecurity("password", true, admin.email, "Mot de passe modifié, autres sessions fermées");
  return null;
}
export async function closeSession() { (await cookies()).delete({ name: COOKIE, path: "/admin" }); }
export async function logActivity(a: Admin, action: string, entity: string, id: string | number = "", detail = "") {
  await sql`insert into activity_log ${sql({ actor: a.email, action, entity, entity_id: String(id), detail: detail.slice(0, 300) })}`;
}
