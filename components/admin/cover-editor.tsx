"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { discardCoverDraft, finishVideo, publishCover, reopenPrevious, saveCoverDraft } from "@/app/admin/actions/cover";
import type { Result } from "@/lib/action";
import { EMPTY_SIDE, filled, type Cover, type Device, type Side } from "@/lib/cover";
import { fill } from "@/components/shop/cover";
import { Icon, src } from "@/components/ui";
import { Act, MediaPicker, sendImage, toast } from "./client";
import { Info, Panel, Pill } from "./ui";

export type Clip = { id: string; name: string; bytes: number; width: number; height: number; duration: number };
const ME: Record<Device, { title: string; who: string; icon: string; ratio: string; advice: string }> = {
  desktop: { title: "Vidéo pour ordinateur", who: "Vue sur ordinateur et tablette", icon: "laptop", ratio: "16 / 9", advice: "Affichée bord à bord, sur toute la largeur. Filmez à l'horizontale." },
  mobile: { title: "Vidéo pour téléphone", who: "Vue uniquement sur téléphone", icon: "mobile", ratio: "390 / 680", advice: "Affichée sur tout l'écran du téléphone. Filmez à la verticale." },
};
const mo = (b: number) => `${(b / 1048576).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`, PART = 3.5 * 1024 * 1024;

function meta(url: string) {
  return new Promise<HTMLVideoElement>((ok, ko) => { const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.onloadeddata = () => ok(v); v.onerror = () => ko(new Error("format")); v.src = url; setTimeout(() => ko(new Error("format")), 20000); });
}
/** Capture une image de la vidéo, redressée si besoin, pour servir d'image de secours. */
async function still(url: string, at: number, rotate: number): Promise<string | null> {
  const v = await meta(url); await new Promise<void>((r) => { v.onseeked = () => r(); v.currentTime = Math.min(at, Math.max(0, v.duration - .1)); setTimeout(r, 5000); });
  const c = document.createElement("canvas"), q = rotate === 90 || rotate === 270; c.width = q ? v.videoHeight : v.videoWidth; c.height = q ? v.videoWidth : v.videoHeight;
  const g = c.getContext("2d")!; g.translate(c.width / 2, c.height / 2); g.rotate((rotate * Math.PI) / 180); g.drawImage(v, -v.videoWidth / 2, -v.videoHeight / 2);
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", .88)); return b && sendImage(new File([b], "couverture.webp", { type: "image/webp" }), "Couverture de la boutique");
}

function Preview({ s, ratio, refv }: { s: Side; ratio: string; refv?: React.RefObject<HTMLVideoElement | null> }) {
  return <div className="relative w-full overflow-hidden rounded-lg bg-noir [container-type:size]" style={{ aspectRatio: ratio }}>{s.video ? <video key={s.video} ref={refv} src={`/video/${s.video}`} muted loop playsInline autoPlay style={fill(s)} /> : s.poster ? <img src={src(s.poster, 640)} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `${s.fx}% ${s.fy}%` }} /> : <span className="absolute inset-0 grid place-content-center justify-items-center gap-3 text-ivoire/70"><Icon name="film" className="size-9" />Aucune vidéo</span>}</div>;
}
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")},${Math.floor((t % 1) * 10)}`;
/** Ce que chaque visiteur voit réellement, d'après la version en ligne. */
function Live({ live, clips }: { live: Cover; clips: Clip[] }) {
  return <Panel title="En ce moment sur la boutique"><ul className="grid gap-5 lg:grid-cols-2">{(["desktop", "mobile"] as const).map((k) => { const s = live[k], c = clips.find((x) => x.id === s.video), shown = live.enabled && filled(s); return (
    <li key={k} className="flex gap-4 rounded-lg border border-trait p-4"><span className={`grid flex-none place-items-center overflow-hidden rounded-md bg-noir text-ivoire/60 ${k === "desktop" ? "h-20 w-32" : "h-28 w-16"}`}>{s.poster ? <img src={src(s.poster, 320)} alt="" className="h-full w-full object-cover" style={{ objectPosition: `${s.fx}% ${s.fy}%` }} /> : <Icon name={ME[k].icon} />}</span>
      <div className="min-w-0"><p className="font-medium">{k === "desktop" ? "Ordinateur et tablette" : "Téléphone"}</p>{!shown ? <p className="text-[.9375rem] text-pierre">Couverture vidéo non affichée.</p> : <dl className="mt-1 space-y-0.5 text-[.9375rem]"><div><dt className="inline text-pierre">Vidéo : </dt><dd className="inline [overflow-wrap:anywhere]">{c ? `${c.name || "sans nom"}, ${c.width} × ${c.height}, ${Math.round(c.duration)} s` : "aucune, la photo reste affichée"}</dd></div><div><dt className="inline text-pierre">Photo de secours : </dt><dd className="inline">{s.poster ? "l'image ci-contre" : "aucune"}</dd></div></dl>}<a href={`#couverture-${k}`} className="mt-1.5 inline-block text-sm underline underline-offset-4">Modifier</a></div></li>); })}</ul></Panel>;
}
function SidePanel({ k, s, live, clip, clips, set, note }: { k: Device; s: Side; live: Side; clip?: Clip; clips: Clip[]; set: (s: Side) => void; note: (c: Clip) => void }) {
  const [t, setT] = useState<number | null>(null), others = clips.filter((c) => c.id !== s.video);
  const me = ME[k], [prog, setProg] = useState<number | null>(null), [busy, setBusy] = useState(false), v = useRef<HTMLVideoElement>(null), changed = JSON.stringify(s) !== JSON.stringify(live);
  const send = async (file: File) => {
    if (file.size > 45 * 1024 * 1024) return toast({ error: `Cette vidéo pèse ${mo(file.size)}. Le maximum est de 45 Mo.` });
    setProg(0); const url = URL.createObjectURL(file);
    try {
      const m = await meta(url).catch(() => null); if (!m) return toast({ error: "Ce navigateur ne sait pas lire cette vidéo. Exportez-la en MP4 (H.264)." });
      const id = crypto.randomUUID(), n = Math.ceil(file.size / PART);
      for (let i = 0; i < n; i++) {
        const go = () => fetch(`/admin/televersement?id=${id}&n=${i}`, { method: "POST", body: file.slice(i * PART, (i + 1) * PART) }).catch(() => null);
        let r = await go(); if (!r?.ok && r?.status !== 401) r = await go();
        if (!r?.ok) return toast({ error: (await r?.json().catch(() => null))?.error ?? "Connexion interrompue pendant l'envoi. Réessayez." });
        setProg(Math.round(((i + 1) / (n + 1)) * 100));
      }
      const info = { name: file.name, width: m.videoWidth, height: m.videoHeight, duration: m.duration }, r = await finishVideo(id, n, info).catch((): Result => ({ error: "L'enregistrement a échoué. Réessayez." }));
      if (r.error) return toast(r);
      const poster = await still(url, Math.min(1, m.duration / 3), 0).catch(() => null);
      note({ id, bytes: file.size, ...info }); set({ ...EMPTY_SIDE, video: id, poster }); toast(r);
      if (file.size > 8 * 1024 * 1024) toast({ ok: `Conseil : ${mo(file.size)}, c'est lourd en 4G. Visez moins de 5 Mo.` });
    } finally { URL.revokeObjectURL(url); setProg(null); }
  };
  const turn = async () => { const rotate = ((s.rotate + 90) % 360) as Side["rotate"], next = { ...s, rotate, fx: 50, fy: 50 }; set(next); if (s.video) { setBusy(true); const poster = await still(`/video/${s.video}`, v.current?.currentTime ?? 1, rotate).catch(() => null); setBusy(false); if (poster) set({ ...next, poster }); } };
  const grab = async () => { setBusy(true); const p = await still(`/video/${s.video}`, v.current?.currentTime ?? 1, s.rotate).catch(() => null); setBusy(false); if (p) { set({ ...s, poster: p }); toast({ ok: "Photo de secours créée à partir de la vidéo." }); } };
  const pick = (accept: string, label: string, on: (f: File) => void, main?: boolean) => <label className={`abtn ${main ? "abtn-p" : ""} has-focus-visible:outline-2 has-focus-visible:outline-or`}>{label}<input type="file" accept={accept} className="sr-only" disabled={prog !== null || busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) on(f); }} /></label>;
  const slide = (label: string, key: "fx" | "fy", a: string, b: string) => <div><label className="etiq" htmlFor={`${k}-${key}`}>{label}</label><input id={`${k}-${key}`} type="range" min={0} max={100} value={s[key]} onChange={(e) => set({ ...s, [key]: Number(e.target.value) })} className="h-9 w-full accent-noir" /><p className="flex justify-between text-[.8125rem] text-pierre"><span>{a}</span><span>{b}</span></p></div>;
  return (
    <Panel id={`couverture-${k}`} className="!p-0 overflow-hidden">
      <header className="flex items-center gap-4 bg-noir px-5 py-4 text-ivoire md:px-7"><Icon name={me.icon} className="size-8 flex-none text-or-clair" /><div className="flex-1"><h2 className="font-display text-[1.5rem] leading-tight">{me.title}</h2><p className="text-sm text-ivoire/75">{me.who}</p></div>{changed ? <Pill tone="attente">Modifiée</Pill> : filled(s) ? <Pill tone="ok">En ligne</Pill> : <Pill tone="neutre">Vide</Pill>}</header>
      <div className={`grid gap-6 p-5 md:p-7 ${k === "desktop" ? "" : "sm:grid-cols-[13rem_1fr]"}`}>
        <div><Preview s={s} ratio={me.ratio} refv={v} /><p className="mt-2 text-sm text-pierre">{me.advice}</p></div>
        <div className="space-y-6">
          <div><p className="mb-2 font-medium">Vidéo affichée</p>{clip && <p className="mb-3 text-[.9375rem]"><span className="font-medium [overflow-wrap:anywhere]">{clip.name || "Vidéo"}</span><span className="block text-sm text-pierre">{clip.width} × {clip.height} · {Math.round(clip.duration)} s · {mo(clip.bytes)}</span></p>}
            <div className="flex flex-wrap gap-2">{pick("video/mp4,video/webm,video/quicktime", prog !== null ? `Envoi ${prog} %` : s.video ? "Remplacer la vidéo" : "Ajouter une vidéo", send, true)}{s.video && <button type="button" className="abtn abtn-d" disabled={prog !== null || busy} onClick={() => set({ ...s, video: null })}>Supprimer</button>}</div>
            {prog !== null && <progress className="mt-3 h-1.5 w-full accent-noir" max={100} value={prog} aria-label="Envoi de la vidéo" />}<p className="mt-2 text-sm text-pierre">MP4 de 45 Mo au plus. Le son n&apos;est pas diffusé.</p>
            {others.length > 0 && <details className="mt-3"><summary className="text-[.9375rem] underline underline-offset-4">Reprendre une vidéo déjà envoyée</summary><ul className="mt-2 divide-y divide-trait rounded-lg border border-trait">{others.map((c) => <li key={c.id} className="flex items-center gap-3 p-2.5"><video src={`/video/${c.id}#t=1`} muted playsInline preload="metadata" className="h-14 w-20 flex-none rounded bg-noir object-cover" /><span className="min-w-0 flex-1 text-sm"><span className="block truncate font-medium">{c.name || "Vidéo"}</span><span className="text-pierre">{c.width} × {c.height} · {mo(c.bytes)}</span></span><button type="button" className="abtn" disabled={busy || prog !== null} onClick={async () => { setBusy(true); const poster = await still(`/video/${c.id}`, Math.min(1, c.duration / 3), 0).catch(() => null); setBusy(false); setT(null); set({ ...EMPTY_SIDE, video: c.id, poster }); }}>Choisir</button></li>)}</ul></details>}</div>
          {filled(s) && <fieldset className="space-y-3"><legend className="mb-1 font-medium">Cadrage</legend>{slide("Horizontal", "fx", "Gauche", "Droite")}{slide("Vertical", "fy", "Haut", "Bas")}{s.video && <button type="button" className="abtn" disabled={busy} onClick={turn}>Redresser d&apos;un quart de tour</button>}</fieldset>}
          <div><p className="font-medium">Photo de secours</p><p className="mb-3 text-sm text-pierre">Montrée avant la vidéo, ou à sa place si l&apos;appareil bloque la lecture.</p><div className="flex items-center gap-4"><span className="grid h-24 w-24 self-start flex-none place-items-center overflow-hidden rounded border border-trait bg-ivoire text-pierre">{s.poster ? <img src={src(s.poster, 320)} alt="Photo de secours" className="h-full w-full object-cover" /> : <Icon name="image" />}</span><div className="flex flex-wrap gap-2">{pick("image/*", "Envoyer une photo", async (f) => { setBusy(true); const id = await sendImage(f, "Couverture de la boutique"); setBusy(false); if (id) set({ ...s, poster: id }); })}<MediaPicker disabled={busy || prog !== null} onPick={(id) => set({ ...s, poster: id })} />{s.poster && <button type="button" className="abtn" onClick={() => set({ ...s, poster: null })}>Retirer</button>}</div></div>
            {s.video && clip && clip.duration > 0 && <div className="mt-4 rounded-lg bg-ivoire p-4"><label className="etiq" htmlFor={`${k}-instant`}>Ou une image précise de la vidéo</label><input id={`${k}-instant`} type="range" min={0} max={Math.max(0, clip.duration - .1).toFixed(1)} step={.1} value={t ?? 0} onChange={(e) => { const x = Number(e.target.value); setT(x); if (v.current) { v.current.pause(); v.current.currentTime = x; } }} className="h-9 w-full accent-noir" /><div className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm tabular-nums text-pierre">{t === null ? "Déplacez le curseur : l'image s'arrête dans l'aperçu." : `Image à ${clock(t)}`}</span><button type="button" className="abtn" disabled={busy || t === null} onClick={async () => { await grab(); setT(null); v.current?.play().catch(() => {}); }}>{busy ? "Un instant…" : "Utiliser cette image"}</button></div></div>}</div>
        </div>
      </div>
    </Panel>
  );
}
/** Page réelle dans un cadre à l'échelle : les règles d'affichage s'appliquent comme sur l'appareil. */
function Screen({ device, version, v, title }: { device: Device; version: string; v: number; title: string }) {
  const box = useRef<HTMLDivElement>(null), [k, setK] = useState(0), [w, h] = device === "desktop" ? [1440, 860] : [390, 780];
  useEffect(() => { const o = new ResizeObserver(([e]) => setK(Math.min(1, e.contentRect.width / w))); o.observe(box.current!); return () => o.disconnect(); }, [w]);
  return <figure><figcaption className="mb-2 font-medium">{title}</figcaption><div ref={box} className={device === "mobile" ? "mx-auto max-w-[20rem]" : ""}><div className={`overflow-hidden border border-noir bg-noir ${device === "mobile" ? "rounded-[1.75rem] border-8" : "rounded-lg border-4"}`} style={{ height: h * k + (device === "mobile" ? 16 : 8) }}>{k > 0 && <iframe key={v} title={`${title}, ${device === "desktop" ? "ordinateur" : "téléphone"}`} src={`/admin/apercu/couverture?version=${version}`} style={{ width: w, height: h, transform: `scale(${(w * k - (device === "mobile" ? 16 : 8)) / w})`, transformOrigin: "0 0", border: 0 }} />}</div></div></figure>;
}
export function CoverEditor({ live, initial, hasDraft, hasPrevious, clips}: { live: Cover; initial: Cover; hasDraft: boolean; hasPrevious: boolean; clips: Clip[] }) {
  const [c, setC] = useState(initial), [more, setMore] = useState<Clip[]>([]), [device, setDevice] = useState<Device>("desktop"), [ver, setVer] = useState(0), [saved, setSaved] = useState(true), [busy, start] = useTransition(), t = useRef<ReturnType<typeof setTimeout>>(undefined), last = useRef(initial), router = useRouter();
  const seed = JSON.stringify(initial);
  useEffect(() => { const x = JSON.parse(seed) as Cover; if (JSON.stringify(last.current) !== seed && saved) { last.current = x; setC(x); setVer((n) => n + 1); } /* le serveur a changé de version */ }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const update = (f: (o: Cover) => Cover) => { const n = f(last.current); last.current = n; setC(n); setSaved(false); clearTimeout(t.current); t.current = setTimeout(async () => { const r = await saveCoverDraft(n).catch((): Result => ({ error: "Brouillon non enregistré : connexion interrompue." })); if (r.error) toast(r); else if (last.current === n) { setSaved(true); setVer((x) => x + 1); } }, 700); };
  const dirty = JSON.stringify(c) !== JSON.stringify(live), all = [...more, ...clips];
  const publish = () => start(async () => { clearTimeout(t.current); const r = await publishCover(last.current).catch((): Result => ({ error: "Publication interrompue. Réessayez." })); toast(r); if (!r.error) { setSaved(true); setVer((x) => x + 1); router.refresh(); } });
  return (
    <div className="space-y-6">
      <div className="sticky top-16 z-10 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-trait bg-white px-5 py-4 lg:top-4 md:px-7">
        <label className="flex flex-1 items-center gap-3.5"><input type="checkbox" role="switch" className="inter" checked={c.enabled} onChange={(e) => update((o) => ({ ...o, enabled: e.target.checked }))} /><span className="font-medium">Couverture vidéo activée</span></label>
        <p role="status" className="text-sm">{!saved ? "Enregistrement du brouillon…" : dirty ? <Pill tone="attente">Brouillon non publié</Pill> : <Pill tone="ok">La boutique est à jour</Pill>}</p>
        <div className="flex flex-wrap gap-2">{(dirty || hasDraft) && <Act run={async () => { clearTimeout(t.current); const r = await discardCoverDraft(); if (!r.error) { last.current = live; setC(live); setSaved(true); setVer((x) => x + 1); } return r; }} title="Abandonner les changements ?" confirm="La version en ligne reste inchangée.">Annuler</Act>}{hasPrevious && !dirty && <Act run={reopenPrevious}>Version précédente</Act>}<button type="button" className="abtn abtn-p" disabled={busy || !dirty} onClick={publish}>{busy ? "Publication…" : "Publier"}</button></div>
      </div>
      <Live live={live} clips={all} />
      <div className="grid gap-6 2xl:grid-cols-2">{(["desktop", "mobile"] as const).map((k) => <SidePanel key={k} k={k} s={c[k]} live={live[k]} clip={all.find((x) => x.id === c[k].video)} clips={all} note={(x) => setMore((l) => [x, ...l])} set={(s) => update((o) => ({ ...o, [k]: s }))} />)}</div>
      <Panel title="Vérifier avant de publier" aside={<div role="group" aria-label="Appareil" className="flex gap-1 rounded-lg border border-trait p-1">{(["desktop", "mobile"] as const).map((d) => <button type="button" key={d} aria-pressed={device === d} onClick={() => setDevice(d)} className="flex min-h-10 items-center gap-2 rounded-md px-4 text-[.9375rem] aria-pressed:bg-noir aria-pressed:text-ivoire"><Icon name={ME[d].icon} />{d === "desktop" ? "Ordinateur" : "Téléphone"}</button>)}</div>}>
        <div className={`grid gap-6 ${dirty ? "lg:grid-cols-2" : ""}`}><Screen device={device} version="en-ligne" v={dirty ? 0 : ver} title="Actuellement en ligne" />{dirty && <Screen device={device} version="brouillon" v={ver} title="Nouvelle version" />}</div>
      </Panel>
      <Info>La couverture ne porte ni texte ni bouton : la vidéo occupe toute la place. Le lien ou le titre se gèrent dans les sections suivantes.</Info>
    </div>
  );
}
