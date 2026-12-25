import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthField, AuthForm, AuthShell } from "@/components/admin/auth-form";
import { hasOwner } from "@/lib/auth";
import { dbReady } from "@/lib/db";
import { setupAction } from "../actions/auth";
export const metadata: Metadata = { title: "Installation" };
export default async function Page() {
  if (!dbReady || (await hasOwner())) redirect("/admin/login");
  return <AuthShell title="Votre compte propriétaire" text="Cette page ne sert qu'une fois. Elle se ferme dès que le compte est créé."><AuthForm action={setupAction} submit="Créer le compte"><AuthField label="Jeton d'installation" name="token" type="password" autoComplete="off" hint="La valeur de SETUP_TOKEN, dans les variables d'environnement du projet Vercel." /><AuthField label="Votre nom" name="name" autoComplete="name" /><AuthField label="Adresse e-mail" name="email" type="email" autoComplete="username" /><AuthField label="Mot de passe" name="password" type="password" autoComplete="new-password" minLength={12} hint="12 caractères ou plus." /><AuthField label="Confirmez le mot de passe" name="confirm" type="password" autoComplete="new-password" minLength={12} /></AuthForm></AuthShell>;
}
