"use client";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import type { Result } from "@/lib/action";
import { Icon, src } from "@/components/ui";
import { formatPrice } from "@/lib/pricing";
import { listMedia, searchProducts, uploadMedia, type MediaHit } from "@/app/admin/actions/catalog";

import { Command } from "./command";
/* Notifications */
type Toast = { id: number; text: string; bad: boolean };
let push: (t: Omit<Toast, "id">) => void = () => {};
export const toast = (r: Result | void) => { if (r?.error) push({ text: r.error, bad: true }); else if (r?.ok) push({ text: r.ok, bad: false }); };
export function Toasts() {
  const [list, set] = useState<Toast[]>([]), host = useRef<HTMLDivElement>(null);
  useEffect(() => { push = (t) => { const id = Date.now() + Math.random(); set((l) => [...l.slice(-2), { ...t, id }]); setTimeout(() => set((l) => l.filter((x) => x.id !== id)), t.bad ? 9000 : 4500); }; }, []);
  // Une fenêtre modale occupe la couche supérieure : l'affichage « popover » passe devant elle.
  useEffect(() => { const h = host.current; if (!h) return; if (h.matches(":popover-open")) h.hidePopover(); if (list.length) h.showPopover(); }, [list]);
  return <div ref={host} popover="manual" className="fixed inset-auto bottom-5 right-5 m-0 w-[min(26rem,calc(100vw-2.5rem))] bg-transparent p-0"><div role="status" aria-live="polite" className="grid gap-2">{list.map((t) => <div key={t.id} className={`flex items-start gap-3 rounded-lg px-5 py-4 text-[.9375rem] shadow-xl ${t.bad ? "bg-[#7c2618] text-white" : "bg-noir text-ivoire"}`}><Icon name={t.bad ? "close" : "check"} className="mt-0.5 size-5 flex-none text-or-clair" /><span>{t.text}</span></div>)}</div></div>;
}
/* Navigation */
export type Nav = { href: string; label: string; icon: string; badge?: number };
export function Sidebar({ nav, user, logout, shopUrl }: { nav: Nav[]; user: { name: string }; logout: () => Promise<void>; shopUrl: string }) {
  const path = usePathname(), dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => dlg.current?.close(), [path]);
  const on = (h: string) => (h === "/admin" ? path === h : path.startsWith(h));
  const body = (kbd: boolean) => (
    <div className="flex h-full flex-col">
      <Link href="/admin" className="block px-7 pb-6 pt-7"><img src="/brand/mark.png" alt="Glam’Inside, gestionnaire" width={259} height={182} className="h-10 w-auto object-contain" /></Link>
      <div className="px-4 pb-4"><Command className={`${kbd ? "raccourci " : ""}flex min-h-11 w-full items-center gap-3.5 rounded-lg border border-ivoire/20 px-3.5 text-ivoire/80 transition-colors hover:border-ivoire/50 hover:text-ivoire`} /></div><nav aria-label="Gestionnaire" className="barre-fine flex-1 overflow-y-auto px-4"><ul className="space-y-0.5">{nav.map((n) => (
        <li key={n.href}><Link href={n.href} aria-current={on(n.href) ? "page" : undefined} className="flex min-h-11 items-center gap-3.5 rounded-lg px-3.5 text-ivoire/80 hover:bg-ivoire/8 hover:text-ivoire aria-[current=page]:bg-white aria-[current=page]:font-medium aria-[current=page]:text-noir"><Icon name={n.icon} className="size-5 flex-none" /><span className="flex-1">{n.label}</span>{!!n.badge && <span className="rounded-md bg-current/15 px-1.5 text-sm tabular-nums">{n.badge}</span>}</Link></li>))}</ul></nav>
      <div className="border-t border-ivoire/15 p-4"><a href={shopUrl} target="_blank" className="flex min-h-11 items-center gap-3 rounded-lg px-3.5 text-ivoire/80 hover:bg-ivoire/8 hover:text-ivoire"><Icon name="external" />Voir la boutique</a><form action={logout}><button className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3.5 text-left text-ivoire/80 hover:bg-ivoire/8 hover:text-ivoire"><Icon name="out" /><span className="min-w-0"><span className="block leading-tight">Se déconnecter</span><span className="block truncate text-[.8125rem] text-ivoire/60">{user.name}</span></span></button></form></div>
    </div>
  );
  return (
    <>
      <aside className="no-print fixed inset-y-0 left-0 z-20 hidden w-68 bg-noir text-ivoire lg:block">{body(true)}</aside>
      <div className="no-print sticky top-0 z-20 flex h-16 items-center justify-between bg-noir px-4 text-ivoire lg:hidden"><button onClick={() => dlg.current?.showModal()} aria-label="Ouvrir le menu" className="grid size-12 place-items-center"><Icon name="menu" className="size-6" /></button><img src="/brand/mark.png" alt="Glam’Inside" width={259} height={182} className="h-8 w-auto object-contain" /><Command className="grid size-12 place-items-center" /></div>
      <dialog ref={dlg} aria-label="Menu du gestionnaire" className="menu fixed inset-y-0 left-0 h-dvh w-[min(19rem,86vw)] bg-noir text-ivoire" onClick={(e) => e.target === dlg.current && dlg.current.close()}>{body(false)}</dialog>
    </>
  );
}
/* Formulaires */
export function ActionForm({ action, children, className, onDone, goto, submit = "Enregistrer", foot, sticky, wait }: { action: (p: Result, f: FormData) => Promise<Result>; children: ReactNode; className?: string; onDone?: (r: Result) => void; goto?: string; submit?: string; foot?: ReactNode; sticky?: boolean; wait?: string }) {
  const [res, setRes] = useState<Result>({}), [busy, start] = useTransition(), router = useRouter();
  // Le résultat est traité ici, et non dans un effet : l'enregistrement peut remonter le formulaire.
  const run = (f: FormData) => start(async () => {
    const r = await action({}, f).catch((): Result => ({ error: "Connexion interrompue. Vérifiez votre réseau, puis réessayez." }));
    toast(r); setRes(r); if (r.ok) { onDone?.(r); if (goto) router.push(goto.replace(":id", String(r.id ?? ""))); }
  });
  // onSubmit plutôt que action : React ne vide pas les champs quand le serveur signale une erreur.
  return <form className={className} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(f); }}>{children}{res.error && <p role="alert" className="mt-5 rounded-lg bg-[#f5dcd6] px-4 py-3 text-[.9375rem]">{res.error}</p>}<div className={sticky ? "barre" : "mt-7 flex flex-wrap items-center gap-3"}><button className="abtn abtn-p" disabled={busy || !!wait}>{busy ? "Enregistrement…" : wait || submit}</button>{foot}</div></form>;
}
export function Act({ run, children, className = "abtn", label, confirm, typed, title, goto }: { run: (typed: string) => Promise<Result>; children: ReactNode; className?: string; label?: string; confirm?: ReactNode; typed?: string; title?: string; goto?: string }) {
  const [busy, start] = useTransition(), d = useRef<HTMLDialogElement>(null), router = useRouter(), [v, setV] = useState("");
  const go = () => start(async () => { const r = await run(v); toast(r); if (!r?.error) { d.current?.close(); if (goto) router.push(goto.replace(":id", String(r?.id ?? ""))); } });
  return (
    <>
      <button type="button" className={className} disabled={busy} aria-label={label} title={label} onClick={() => (confirm ? d.current?.showModal() : go())}>{children}</button>
      {confirm && <dialog ref={d} className="modal !w-[min(30rem,calc(100vw-1.5rem))] whitespace-normal text-left text-base font-normal text-noir" aria-label={title ?? "Confirmation"}><h2 className="font-display text-2xl">{title ?? "Confirmer"}</h2><div className="mt-3 text-pierre">{confirm}</div>{typed && <label className="mt-5 block"><span className="etiq">Saisissez « {typed} » pour confirmer</span><input className="champ" value={v} onChange={(e) => setV(e.target.value)} autoComplete="off" /></label>}<div className="mt-7 flex justify-end gap-3"><button type="button" className="abtn" onClick={() => d.current?.close()}>Annuler</button><button type="button" className="abtn abtn-p !border-alerte !bg-alerte" disabled={busy || (!!typed && v.trim() !== typed)} onClick={go}>{busy ? "Un instant…" : "Confirmer"}</button></div></dialog>}
    </>
  );
}
export function Modal({ trigger, title, children, className = "abtn", label, wide }: { trigger: ReactNode; title: string; children: ReactNode; className?: string; label?: string; wide?: boolean }) {
  const d = useRef<HTMLDialogElement>(null), [open, set] = useState(false);
  useEffect(() => { if (open) d.current?.showModal(); }, [open]);
  return <><button type="button" className={className} aria-label={label} title={label} onClick={() => set(true)}>{trigger}</button>{open && <dialog ref={d} className={`modal whitespace-normal text-left text-base font-normal ${wide ? "!w-[min(76rem,calc(100vw-1.5rem))]" : ""}`} aria-label={title} onClose={(e) => e.target === d.current && set(false)}><div className="mb-6 flex items-start justify-between gap-4"><h2 className="font-display text-2xl">{title}</h2><button type="button" className="aicon -mr-2 -mt-2" aria-label="Fermer" onClick={() => d.current?.close()}><Icon name="close" /></button></div>{children}</dialog>}</>;
}
export const Field = ({ label, name, hint, children, className = "", ...p }: { label: string; name: string; hint?: string; children?: ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) => <div className={className}><label className="etiq" htmlFor={p.id ?? `f-${name}`}>{label}</label>{children ?? <input id={`f-${name}`} name={name} className="champ" aria-describedby={hint ? `h-${name}` : undefined} {...p} />}{hint && <p id={`h-${name}`} className="mt-1.5 text-sm text-pierre">{hint}</p>}</div>;
export const Area = ({ label, name, hint, rows = 4, defaultValue, className = "", id = `f-${name}` }: { label: string; name: string; hint?: string; rows?: number; defaultValue?: string; className?: string; id?: string }) => <div className={className}><label className="etiq" htmlFor={id}>{label}</label><textarea id={id} name={name} rows={rows} defaultValue={defaultValue} className="champ" />{hint && <p className="mt-1.5 text-sm text-pierre">{hint}</p>}</div>;
export const Toggle = ({ name, label, hint, defaultChecked }: { name: string; label: string; hint?: string; defaultChecked?: boolean }) => <label className="flex items-start gap-3.5 py-1.5"><input type="checkbox" role="switch" name={name} defaultChecked={defaultChecked} className="inter mt-0.5" /><span><span className="font-medium">{label}</span>{hint && <span className="block text-sm text-pierre">{hint}</span>}</span></label>;

/* Listes à cocher */
export function Checks({ name, options, value }: { name: string; options: { id: number; label: string; sub?: boolean }[]; value: number[] }) {
  const [v, set] = useState(value);
  return <><input type="hidden" name={name} value={JSON.stringify(v)} /><div className="max-h-72 overflow-y-auto rounded-lg border border-[#cfcac0] p-2">{options.length ? options.map((o) => <label key={o.id} className={`flex min-h-10 items-center gap-3 rounded px-2 hover:bg-ivoire ${o.sub ? "ml-6" : ""}`}><input type="checkbox" className="size-4.5 accent-noir" checked={v.includes(o.id)} onChange={(e) => set(e.target.checked ? [...v, o.id] : v.filter((x) => x !== o.id))} />{o.label}</label>) : <p className="p-2 text-sm text-pierre">Aucun élément pour l&apos;instant.</p>}</div></>;
}
/* Ordre */
export function Order({ ids, index, run }: { ids: (number | string)[]; index: number; run: (ids: never[]) => Promise<Result> }) {
  const [busy, start] = useTransition();
  const mv = (d: number) => { const n = [...ids]; [n[index], n[index + d]] = [n[index + d], n[index]]; start(async () => { const r = await run(n as never[]); if (r.error) toast(r); }); };
  return <span className="inline-flex"><button type="button" className="aicon !w-9" disabled={busy || index === 0} onClick={() => mv(-1)} aria-label="Monter"><Icon name="up" className="size-4" /></button><button type="button" className="aicon !w-9" disabled={busy || index === ids.length - 1} onClick={() => mv(1)} aria-label="Descendre"><Icon name="down" className="size-4" /></button></span>;
}
/* Images : redimensionnées et converties en WebP dans le navigateur avant l'envoi. */
async function shrink(file: File): Promise<Blob> {
  try {
    const b = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, 2000 / Math.max(b.width, b.height)), c = document.createElement("canvas");
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height);
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.88)); return out && out.size < 3.6e6 ? out : file;
  } catch { return file; }
}
export async function sendImage(file: File, alt = ""): Promise<string | null> {
  const f = new FormData(); f.set("file", await shrink(file), "image.webp"); f.set("alt", alt);
  const r = await uploadMedia(f).catch((): Result => ({ error: "L'envoi a échoué. Image trop lourde ou connexion interrompue." })); if (r.error) { toast(r); return null; } return String(r.id);
}
/** Photothèque : choisir une photo déjà envoyée, sans la téléverser à nouveau. */
export function MediaPicker({ onPick, label = "Choisir dans mes photos", disabled }: { onPick: (id: string) => void; label?: string; disabled?: boolean }) {
  const d = useRef<HTMLDialogElement>(null), [open, setOpen] = useState(false), [q, setQ] = useState(""), [page, setPage] = useState(0), [r, setR] = useState<{ items: MediaHit[]; more: boolean } | null>(null);
  useEffect(() => { if (open) d.current?.showModal(); }, [open]);
  useEffect(() => { if (!open) return; let live = true; const t = setTimeout(() => listMedia(q, page).then((x) => { if (live) setR((o) => (page && o ? { items: [...o.items, ...x.items], more: x.more } : x)); }).catch(() => { if (live) toast({ error: "Connexion interrompue. Réessayez." }); }), q ? 220 : 0); return () => { live = false; clearTimeout(t); }; }, [open, q, page]);
  return <><button type="button" className="abtn" disabled={disabled} onClick={() => { setQ(""); setPage(0); setR(null); setOpen(true); }}>{label}</button>
    {open && <dialog ref={d} className="modal !w-[min(66rem,calc(100vw-1.5rem))] whitespace-normal text-left text-base font-normal" aria-label="Photothèque" onClose={(e) => e.target === d.current && setOpen(false)}>
      <div className="mb-5 flex items-start justify-between gap-4"><h2 className="font-display text-2xl">Vos photographies</h2><button type="button" className="aicon -mr-2 -mt-2" aria-label="Fermer" onClick={() => d.current?.close()}><Icon name="close" /></button></div>
      <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Nom du produit" aria-label="Rechercher une photo" className="champ" />
      {!r ? <p role="status" className="py-14 text-center text-pierre">Chargement</p> : r.items.length ? <ul className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">{r.items.map((m) => <li key={m.id}><button type="button" className="group block w-full text-left" onClick={() => { onPick(m.id); d.current?.close(); }}><span className="block aspect-square overflow-hidden rounded-lg border border-trait bg-ivoire group-hover:border-noir group-focus-visible:border-noir"><img src={src(m.id, 320)} alt="" loading="lazy" className="h-full w-full object-cover" /></span><span className="mt-1.5 block truncate text-sm">{m.label}</span>{m.width > 0 && <span className="block text-[.8125rem] text-pierre">{m.width} × {m.height}</span>}</button></li>)}</ul> : <p className="py-14 text-center text-pierre">Aucune photo ne correspond.</p>}
      {r?.more && <div className="mt-6 text-center"><button type="button" className="abtn" onClick={() => setPage((n) => n + 1)}>Voir plus de photos</button></div>}</dialog>}</>;
}
export function ImageField({ name, value, onChange, label = "Image", hint, sombre }: { name?: string; value: string | null; onChange?: (v: string | null) => void; label?: string; hint?: string; sombre?: boolean }) {
  const [v, set] = useState(value), [busy, setBusy] = useState(false), change = (x: string | null) => { set(x); onChange?.(x); };
  return (
    <div><span className="etiq">{label}</span>{name && <input type="hidden" name={name} value={v ?? ""} />}
      <div className="flex items-center gap-4"><span className={`relative grid size-24 flex-none place-items-center overflow-hidden rounded-lg border border-trait text-pierre ${sombre && v ? "bg-noir" : "bg-ivoire"}`}>{v ? <img src={src(v, 320)} alt="" className="absolute inset-0 h-full w-full object-contain p-1.5" /> : <Icon name="image" className="size-7" />}</span>
        <div className="flex flex-wrap gap-2"><label className="abtn has-focus-visible:outline-2 has-focus-visible:outline-or">{busy ? "Envoi…" : v ? "Remplacer" : "Envoyer une image"}<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; setBusy(true); const id = await sendImage(f); setBusy(false); if (id) change(id); }} /></label><MediaPicker onPick={change} disabled={busy} />{v && <button type="button" className="abtn" onClick={() => change(null)}>Retirer</button>}</div></div>{hint && <p className="mt-1.5 text-sm text-pierre">{hint}</p>}</div>
  );
}
/* Choix de produits */
type Hit = { id: number; name: string; price: number; image_id: string | null; status: string };
export function ProductPicker({ name, value, onChange, label, hint, max = 500 }: { name?: string; value: number[]; onChange?: (v: number[]) => void; label: string; hint?: string; max?: number }) {
  const [sel, setSel] = useState<Hit[]>([]), [q, setQ] = useState(""), [hits, setHits] = useState<Hit[]>([]), [open, setOpen] = useState(false), first = useRef(value), [ready, setReady] = useState(!value.length);
  useEffect(() => { if (first.current.length) searchProducts("", first.current).then((r) => { setSel(r); setReady(true); }); }, []);
  useEffect(() => { if (!open) return; let live = true; const t = setTimeout(() => searchProducts(q).then((r) => live && setHits(r)), 220); return () => { live = false; clearTimeout(t); }; }, [q, open]);
  const put = (n: Hit[]) => { setSel(n); onChange?.(n.map((x) => x.id)); };
  const Row = ({ p }: { p: Hit }) => <><span className="size-10 flex-none overflow-hidden rounded bg-ivoire">{p.image_id && <img src={src(p.image_id, 320, true)} alt="" loading="lazy" className="h-full w-full object-cover" />}</span><span className="min-w-0 flex-1 truncate text-left text-[.9375rem]">{p.name}</span><span className="text-sm tabular-nums text-pierre">{formatPrice(p.price)}</span></>;
  return (
    <div className="relative"><span className="etiq">{label}</span>{name && <input type="hidden" name={name} value={JSON.stringify(ready ? sel.map((s) => s.id) : value)} />}
      {sel.length > 0 && <ul className="mb-2 max-h-72 space-y-1 overflow-y-auto">{sel.map((p, i) => <li key={p.id} className="flex items-center gap-3 rounded-lg border border-trait bg-white p-1.5"><Row p={p} />{i > 0 && <button type="button" className="aicon !size-9" aria-label={`Monter ${p.name}`} onClick={() => { const n = [...sel]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; put(n); }}><Icon name="up" className="size-4" /></button>}<button type="button" className="aicon !size-9" aria-label={`Retirer ${p.name}`} onClick={() => put(sel.filter((x) => x.id !== p.id))}><Icon name="close" className="size-4" /></button></li>)}</ul>}
      {sel.length < max && <input type="search" className="champ" placeholder="Rechercher un produit à ajouter" aria-label={`${label} : rechercher un produit`} value={q} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 180)} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />}
      {open && <ul className="absolute z-10 mt-1 max-h-80 w-full overflow-y-auto rounded-lg border border-trait bg-white p-1.5 shadow-xl">{hits.filter((h) => !sel.some((s) => s.id === h.id)).map((h) => <li key={h.id}><button type="button" className="flex w-full items-center gap-3 rounded-md p-1.5 hover:bg-ivoire" onMouseDown={(e) => e.preventDefault()} onClick={() => { put([...sel, h]); setQ(""); }}><Row p={h} /></button></li>)}{!hits.length && <li className="p-3 text-sm text-pierre">Aucun produit trouvé.</li>}</ul>}
      {hint && <p className="mt-1.5 text-sm text-pierre">{hint}</p>}</div>
  );
}
export function AutoFilter({ children, className }: { children: ReactNode; className?: string }) {
  const f = useRef<HTMLFormElement>(null), t = useRef<ReturnType<typeof setTimeout>>(undefined), router = useRouter(), path = usePathname();
  const go = () => { const u = new URLSearchParams([...new FormData(f.current!)].filter(([, v]) => v).map(([k, v]) => [k, String(v)])); router.replace(`${path}${u.size ? `?${u}` : ""}`, { scroll: false }); };
  return <form ref={f} className={className} onSubmit={(e) => { e.preventDefault(); go(); }} onChange={(e) => { clearTimeout(t.current); t.current = setTimeout(go, (e.target as unknown as HTMLInputElement).type === "search" ? 350 : 0); }}>{children}</form>;
}
export const PrintButton = () => <button className="abtn abtn-p" onClick={() => print()}><Icon name="print" />Imprimer</button>;
