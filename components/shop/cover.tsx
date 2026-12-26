"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { objectPosition, WIDE, type Cover, type Side } from "@/lib/cover";
import flux from "@/lib/flux.json";
import { Icon, src } from "@/components/ui";

const turned = (r: number) => r === 90 || r === 270;
/** Une vidéo couvre son cadre sans être étirée, même redressée d'un quart de tour. */
export const fill = (s: Side): CSSProperties => ({
  position: "absolute", left: "50%", top: "50%", maxWidth: "none", objectFit: "cover", objectPosition: objectPosition(s),
  width: turned(s.rotate) ? "100cqh" : "100cqw", height: turned(s.rotate) ? "100cqw" : "100cqh", transform: `translate(-50%, -50%) rotate(${s.rotate}deg)`,
});
const css = (o: CSSProperties) => Object.entries(o).map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${v}`).join(";");
/** Fichiers allégés servis par le réseau de Vercel quand ils existent ; sinon le fichier envoyé par le propriétaire. */
const files = (id: string) => (flux as Record<string, { webm: string; mp4: string }>)[id] ?? { webm: "", mp4: `/video/${id}` };
const side = (s: Side) => (s.video ? JSON.stringify({ ...files(s.video), css: css(fill(s)) }) : "null");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/**
 * Démarrage sans attendre React : ce script court s'exécute dès que le navigateur lit la page.
 * Il laisse passer l'image, choisit la seule vidéo de l'appareil, la rend muette et la lance.
 */
const BOOT = `(function(r){var v=r.querySelector("video"),q=matchMedia("${WIDE}"),i=r.parentNode.querySelector("picture img");if(!v)return;
function lance(){v.muted=true;var p=v.play();if(p)p.then(function(){v.removeAttribute("data-bloque")},function(e){if(e&&e.name==="NotAllowedError"){v.setAttribute("data-bloque","");v.dispatchEvent(new Event("bloque"))}})}
function pose(){var k=q.matches?"d":"m",s=JSON.parse(v.getAttribute("data-"+k)||"null");if(v.getAttribute("data-on")===k)return;v.setAttribute("data-on",k);if(!s){v.removeAttribute("src");v.load();return}v.style.cssText=s.css;v.src=s.webm&&v.canPlayType('video/webm; codecs="vp9"')==="probably"?s.webm:s.mp4;if(!v.hasAttribute("data-stop"))lance()}
v.lance=lance;v.pose=pose;if(matchMedia("(prefers-reduced-motion: reduce)").matches){v.setAttribute("data-stop","");return}
var fait=0;function go(){if(!fait){fait=1;pose()}}if(!i||i.complete)go();else{i.addEventListener("load",go);i.addEventListener("error",go);setTimeout(go,1500)}
q.addEventListener&&q.addEventListener("change",pose);
document.addEventListener("visibilitychange",function(){if(!document.hidden&&v.src&&!v.hasAttribute("data-stop"))lance()});
["pointerdown","touchend","keydown"].forEach(function(t){addEventListener(t,function(){if(v.hasAttribute("data-bloque")&&!v.hasAttribute("data-stop"))lance()},{passive:true})})})(document.currentScript.parentNode)`;
type V = HTMLVideoElement & { lance?: () => void; pose?: () => void };

/** Image immédiate, puis vidéo muette en boucle jusqu'à ce que le visiteur appuie sur Pause. */
export function CoverVideo({ cover, label }: { cover: Cover; label: string }) {
  const { desktop, mobile } = cover, host = useRef<HTMLDivElement>(null), [playing, setPlaying] = useState(false), [blocked, setBlocked] = useState(false);
  const html = `<video data-d="${esc(side(desktop))}" data-m="${esc(side(mobile))}" muted loop playsinline autoplay preload="auto" aria-hidden="true" tabindex="-1" disablepictureinpicture disableremoteplayback></video><script>${BOOT}</script>`;
  const video = () => host.current?.querySelector("video") as V | null;
  useEffect(() => {
    const el = video(); if (!el) return;
    // Arrivée depuis une autre page : un script inséré par React ne s'exécute pas, on le rejoue.
    if (!el.lance) { const s = document.createElement("script"); s.text = BOOT; host.current!.append(s); }
    const on = () => { setPlaying(true); setBlocked(false); }, off = () => setPlaying(false), no = () => setBlocked(true);
    if (!el.paused && el.currentTime > 0) on(); if (el.hasAttribute("data-bloque") || el.hasAttribute("data-stop")) no();
    el.addEventListener("playing", on); el.addEventListener("pause", off); el.addEventListener("bloque", no);
    // Hors de l'écran, la lecture se suspend pour ne rien coûter ; elle reprend au retour, sauf si le visiteur a choisi Pause.
    const io = new IntersectionObserver(([e]) => { if (el.hasAttribute("data-stop") || !el.src) return; if (e.isIntersecting) { if (el.paused) el.lance?.(); } else el.pause(); });
    io.observe(host.current!); return () => { io.disconnect(); el.removeEventListener("playing", on); el.removeEventListener("pause", off); el.removeEventListener("bloque", no); };
  }, [html]);
  const toggle = () => { const el = video(); if (!el) return; if (el.paused) { el.removeAttribute("data-stop"); el.pose?.(); el.lance?.(); } else { el.setAttribute("data-stop", ""); el.pause(); } };
  const W = [640, 1080, 1600], set = (id: string) => W.map((w) => `${src(id, w)} ${w}w`).join(", "), first = mobile.poster ?? desktop.poster, any = !!(desktop.video || mobile.video);
  return (
    <div className="absolute inset-0 overflow-hidden bg-noir [container-type:size]">
      {first && <picture>
        {desktop.poster && <source media={WIDE} srcSet={set(desktop.poster)} sizes="100vw" />}
        <img src={src(first, 640)} srcSet={set(first)} sizes="100vw" alt={label} fetchPriority="high" decoding="sync" className="absolute inset-0 h-full w-full object-cover object-(--m) md:object-(--d)" style={{ "--m": `${mobile.fx}% ${mobile.fy}%`, "--d": `${desktop.fx}% ${desktop.fy}%` } as CSSProperties} />
      </picture>}
      {any && <div key={html.length} ref={host} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />}
      {any && (blocked && !playing
        ? <button type="button" onClick={toggle} aria-label="Lire la vidéo" className="absolute inset-0 grid place-items-center text-white [animation:voile_.6s_both]"><span className="grid size-20 place-items-center rounded-full border border-white/70 bg-noir/35 backdrop-blur-sm transition-colors hover:bg-white hover:text-noir md:size-24"><Icon name="play" className="ml-1 size-7" /></span></button>
        : <button type="button" onClick={toggle} aria-label={playing ? "Mettre la vidéo en pause" : "Lire la vidéo"} className="absolute bottom-4 right-4 flex h-11 min-w-11 items-center justify-center gap-2.5 rounded-full border border-white/55 bg-noir/40 px-3 text-sm text-white backdrop-blur-sm transition-colors duration-300 hover:bg-white hover:text-noir md:bottom-6 md:right-8 md:px-5"><Icon name={playing ? "pause" : "play"} className="size-3.5" /><span className="max-md:sr-only">{playing ? "Pause" : "Lecture"}</span></button>)}
    </div>
  );
}
