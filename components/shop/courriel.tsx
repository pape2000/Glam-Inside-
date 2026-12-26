"use client";
import { useEffect, useRef } from "react";
import { relayer } from "@/components/relais";
/** Prévient l'équipe depuis la page de confirmation. Invisible, et sans effet sur la commande. */
export function Courriel({ token }: { token: string }) {
  const vu = useRef(false);
  useEffect(() => { if (vu.current) return; vu.current = true; relayer("/api/courriel", { token }).catch(() => {}); }, [token]);
  return null;
}
