"use server";
import { redirect } from "next/navigation";
import { closeSession, currentAdmin, login, logSecurity } from "@/lib/auth";
import { sql } from "@/lib/db";
type S = { error?: string };
export async function loginAction(_: S, f: FormData): Promise<S> {
  const e = await login(String(f.get("code") ?? "").slice(0, 200));
  if (e) return { error: e }; redirect("/admin");
}
export async function logoutAction() {
  const a = await currentAdmin();
  if (a) { await sql`update admin_sessions set revoked_at = now() where id = ${a.sessionId}`; await logSecurity("logout", true); }
  await closeSession(); redirect("/admin/login");
}
