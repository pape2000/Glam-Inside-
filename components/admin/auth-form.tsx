"use client";
import { useActionState, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui";
export function AuthForm({ action, children, submit }: { action: (s: { error?: string }, f: FormData) => Promise<{ error?: string }>; children: ReactNode; submit: string }) {
  const [s, run, busy] = useActionState(action, {});
  return <form action={run} className="mt-9 space-y-5">{children}<p role="alert" className={s.error ? "border-l-2 border-or pl-4 text-[.9375rem]" : "sr-only"}>{s.error ?? ""}</p><button className="btn btn-noir w-full" disabled={busy}>{busy ? "Vérification…" : submit}</button></form>;
}
export function CodeField() {
  const [show, set] = useState(false);
  return <div><label className="etiq" htmlFor="code">Code d&apos;accès</label><div className="relative"><input id="code" name="code" type={show ? "text" : "password"} required autoFocus autoComplete="current-password" autoCapitalize="characters" spellCheck={false} maxLength={100} className="champ !min-h-14 !pr-14 tracking-[.12em]" /><button type="button" onClick={() => set(!show)} aria-pressed={show} aria-label="Afficher le code" className="absolute inset-y-0 right-1 grid w-12 place-items-center text-pierre hover:text-noir"><Icon name="eye" /></button></div></div>;
}
export const AuthShell = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => (
  <main className="sombre grid min-h-dvh place-content-center bg-noir px-6 py-14 text-ivoire"><div className="w-[min(23rem,86vw)]"><img src="/brand/logo.png" alt="Glam’Inside" width={279} height={311} className="mx-auto mb-10 h-32 w-auto" /><h1 className="font-display text-4xl">{title}</h1><p className="mt-2 text-ivoire/75">{text}</p>{children}</div></main>
);
