import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthField, AuthForm, AuthShell } from "@/components/admin/auth-form";
import { currentAdmin, hasOwner } from "@/lib/auth";
import { dbReady } from "@/lib/db";
import { loginAction } from "../actions/auth";
export const metadata: Metadata = { title: "Connexion" };
export default async function Page() {
  if (!dbReady) return <AuthShell title="Gestionnaire" text="La base de données n'est pas encore reliée à ce site. La connexion s'activera dès que la variable POSTGRES_URL sera configurée sur Vercel."><span /></AuthShell>;
  if (await currentAdmin()) redirect("/admin"); if (!(await hasOwner())) redirect("/admin/setup");
  return <AuthShell title="Bon retour" text="Connectez-vous pour gérer la boutique."><AuthForm action={loginAction} submit="Se connecter"><AuthField label="Adresse e-mail" name="email" type="email" autoComplete="username" autoFocus /><AuthField label="Mot de passe" name="password" type="password" autoComplete="current-password" /></AuthForm></AuthShell>;
}
