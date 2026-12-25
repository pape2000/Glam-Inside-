// Mot de passe perdu : POSTGRES_URL=… NEW_PASSWORD=… npm run admin:reset -- email@exemple.com
import { randomBytes, scryptSync } from "node:crypto";
import postgres from "postgres";
const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL, pw = process.env.NEW_PASSWORD ?? "", email = process.argv[2]?.toLowerCase();
if (!url || !email || pw.length < 12) { console.error("Requis : POSTGRES_URL, NEW_PASSWORD (12 caractères ou plus) et l'e-mail en argument."); process.exit(1); }
const sql = postgres(url, { max: 1, prepare: false, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : "require" });
const salt = randomBytes(16), hash = `scrypt$32768$${salt.toString("base64")}$${scryptSync(pw.normalize("NFKC"), salt, 64, { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 }).toString("base64")}`;
const [u] = await sql`update admin_users set password_hash = ${hash}, password_changed_at = now() where email = ${email} returning id`;
if (u) await sql`update admin_sessions set revoked_at = now() where user_id = ${u.id} and revoked_at is null`;
console.log(u ? "Mot de passe remplacé, sessions fermées." : "Aucun compte avec cet e-mail.");
await sql.end();
