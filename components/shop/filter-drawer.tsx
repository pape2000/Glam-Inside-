"use client";
import { useRef, type ReactNode } from "react";
import { Icon } from "@/components/ui";
/** Volet des filtres : les produits restent visibles derrière, la page ne saute pas. */
export function FilterDrawer({ count, children }: { count: number; children: ReactNode }) {
  const d = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" onClick={() => d.current?.showModal()} className="flex min-h-11 items-center gap-2.5 font-medium"><Icon name="sliders" />Filtrer{count > 0 && <span className="grid size-5.5 place-items-center rounded-full bg-noir text-xs text-white">{count}</span>}</button>
      <dialog ref={d} aria-label="Filtres" className="tiroir fixed inset-y-0 left-auto right-0 h-dvh w-[min(27rem,100vw)] bg-blanc" onClick={(e) => e.target === d.current && d.current.close()} onSubmit={() => d.current?.close()}>
        <div className="flex h-full flex-col"><div className="flex items-center justify-between border-b border-trait px-6 py-4"><h2 className="t3">Filtrer</h2><button type="button" onClick={() => d.current?.close()} aria-label="Fermer les filtres" className="-mr-3 grid size-12 place-items-center"><Icon name="close" className="size-6" /></button></div>{children}</div>
      </dialog>
    </>
  );
}
