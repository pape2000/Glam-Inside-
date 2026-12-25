// Définit le code d'accès du gestionnaire : seule son empreinte scrypt est enregistrée.
// POSTGRES_URL=… node scripts/set-code.mjs            → génère un code et l'affiche une seule fois
// POSTGRES_URL=… ADMIN_CODE=… node scripts/set-code.mjs → utilise le code fourni
import { randomBytes, randomInt, scryptSync } from "node:crypto";
import postgres from "postgres";
const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL; if (!url) { console.error("POSTGRES_URL manquante."); process.exit(1); }
const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", code = process.env.ADMIN_CODE || Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => A[randomInt(A.length)]).join("")).join("-");
const norm = code.normalize("NFKC").replace(/[\s\-–—.]+/g, "").toUpperCase(); if (norm.length < 10) { console.error("Code trop court."); process.exit(1); }
const salt = randomBytes(16), hash = `scrypt$32768$${salt.toString("base64")}$${scryptSync(norm, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 }).toString("base64")}`;
const sql = postgres(url, { max: 1, prepare: false, ssl: /@?(localhost|127\.0\.0\.1)/.test(url) ? false : "require" });
const [u] = await sql`select id from admin_users order by created_at limit 1`;
if (u) { await sql`update admin_users set password_hash = ${hash}, password_changed_at = now() where id = ${u.id}`; await sql`update admin_sessions set revoked_at = now() where revoked_at is null`; }
else await sql`insert into admin_users (email, name, password_hash) values ('proprietaire', 'Propriétaire', ${hash})`;
console.log(process.env.ADMIN_CODE ? "Code enregistré, sessions fermées." : `Code d'accès : ${code}`);
await sql.end();
