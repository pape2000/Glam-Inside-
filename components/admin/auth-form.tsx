"use client";
import { useActionState, type ReactNode } from "react";
export function AuthForm({ action, children, submit }: { action: (s: { error?: string }, f: FormData) => Promise<{ error?: string }>; children: ReactNode; submit: string }) {
  const [s, run, busy] = useActionState(action, {});
  return <form action={run} className="mt-9 space-y-5">{children}<p role="alert" className={s.error ? "rounded-lg bg-[#f5dcd6] px-4 py-3 text-[.9375rem]" : "sr-only"}>{s.error ?? ""}</p><button className="btn btn-noir w-full" disabled={busy}>{busy ? "Un instant…" : submit}</button></form>;
}
export const AuthField = ({ label, name, hint, ...p }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => <div><label className="etiq" htmlFor={name}>{label}</label><input id={name} name={name} required className="champ" {...p} />{hint && <p className="mt-1.5 text-sm text-pierre">{hint}</p>}</div>;
export const AuthShell = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => (
  <main className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]"><div className="hidden place-content-center bg-noir lg:grid"><img src="/brand/logo.png" alt="Glam’Inside" width={279} height={311} className="h-80 w-auto" /></div><div className="grid place-content-center bg-ivoire px-6 py-14"><div className="w-[min(25rem,86vw)]"><img src="/brand/mark.png" alt="" width={259} height={182} className="mb-10 h-16 w-auto lg:hidden" /><h1 className="font-display text-4xl">{title}</h1><p className="mt-2 text-pierre">{text}</p>{children}</div></div></main>
);
