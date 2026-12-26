"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { resendMail } from "@/app/admin/actions/orders";
import type { Result } from "@/lib/action";
import { relayer } from "@/components/relais";
import { Act } from "./client";
/** Tant que le gestionnaire est ouvert, les e-mails restés en attente partent d'ici. */
export function MailRelay() {
  const router = useRouter();
  useEffect(() => {
    let busy = false, off = false;
    const go = async () => { if (busy || document.hidden) return; busy = true; try { for (let n = 0; n < 5 && !off; n++) { if ((await relayer("/admin/courriel", {})) !== "envoye") break; router.refresh(); await new Promise((r) => setTimeout(r, 1300)); } } finally { busy = false; } };
    go(); const t = setInterval(go, 45000); document.addEventListener("visibilitychange", go);
    return () => { off = true; clearInterval(t); document.removeEventListener("visibilitychange", go); };
  }, [router]);
  return null;
}
export function MailButton({ id, sent }: { id: number; sent: boolean }) {
  const router = useRouter();
  const run = async (): Promise<Result> => { const r = await resendMail(id); if (!r.relais) return r; const x = await relayer("/admin/courriel", { id }); router.refresh(); return x === "envoye" || x === "fait" ? { ok: "E-mail envoyé." } : { error: "EmailJS n'a pas accepté l'e-mail. La raison s'affiche ici, et un nouvel essai suivra." }; };
  return <Act run={run} className="abtn" title="Envoyer l'e-mail de cette commande ?" confirm="Il part à l'adresse de l'équipe. Le client ne reçoit rien.">{sent ? "Renvoyer" : "Envoyer maintenant"}</Act>;
}
