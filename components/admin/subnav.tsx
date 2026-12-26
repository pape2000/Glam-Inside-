"use client";
import { useEffect, useRef, type ReactNode } from "react";
/** Sous-rubriques d'une page, sur une seule ligne. Sur téléphone, la rubrique ouverte est amenée dans l'écran. */
export function SubNav({ label, current, children }: { label: string; current: string; children: ReactNode }) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => { const n = nav.current, a = n?.querySelector<HTMLElement>("[aria-current=page]"); if (n && a) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; }, [current]);
  return <nav ref={nav} aria-label={label} className="rubriques relative">{children}</nav>;
}
