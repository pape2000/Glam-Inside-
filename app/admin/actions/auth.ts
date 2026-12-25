"use server";
import { redirect } from "next/navigation";
import { closeSession, createOwner, currentAdmin, login, logSecurity } from "@/lib/auth";
import { sql } from "@/lib/db";
type S = { error?: string };
export async function loginAction(_: S, f: FormData): Promise<S> {
  const e = await login(String(f.get("email") ?? ""), String(f.get("password") ?? ""));
  if (e) return { error: e }; redirect("/admin");
}
export async function setupAction(_: S, f: FormData): Promise<S> {
  const p = String(f.get("password") ?? "");
  if (p !== String(f.get("confirm") ?? "")) return { error: "Les deux mots de passe sont différents." };
  const e = await createOwner(String(f.get("token") ?? ""), String(f.get("name") ?? ""), String(f.get("email") ?? ""), p);
  if (e) return { error: e }; redirect("/admin");
}
export async function logoutAction() {
  const a = await currentAdmin();
  if (a) { await sql`update admin_sessions set revoked_at = now() where id = ${a.sessionId}`; await logSecurity("logout", true, a.email); }
  await closeSession(); redirect("/admin/login");
}
