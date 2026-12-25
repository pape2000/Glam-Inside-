import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm, AuthShell, CodeField } from "@/components/admin/auth-form";
import { currentAdmin } from "@/lib/auth";
import { dbReady } from "@/lib/db";
import { loginAction } from "../actions/auth";
export const metadata: Metadata = { title: "Connexion" };
export default async function Page() {
  if (!dbReady) return <AuthShell title="Gestionnaire" text="La base de données n'est pas reliée à ce site."><span /></AuthShell>;
  if (await currentAdmin()) redirect("/admin");
  return <AuthShell title="Gestionnaire" text="Entrez votre code d'accès."><AuthForm action={loginAction} submit="Ouvrir"><CodeField /></AuthForm></AuthShell>;
}
