"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { objectPosition, WIDE, type Cover, type Device, type Side } from "@/lib/cover";
import { Icon, src } from "@/components/ui";

const turned = (r: number) => r === 90 || r === 270;
/** Une vidéo couvre son cadre sans être étirée, même redressée d'un quart de tour. */
export const fill = (s: Side): CSSProperties => ({
  position: "absolute", left: "50%", top: "50%", maxWidth: "none", objectFit: "cover", objectPosition: objectPosition(s),
  width: turned(s.rotate) ? "100cqh" : "100cqw", height: turned(s.rotate) ? "100cqw" : "100cqh", transform: `translate(-50%, -50%) rotate(${s.rotate}deg)`,
});
/** Affiche l'image de secours, puis la seule vidéo destinée à l'appareil du visiteur. */
export function CoverVideo({ cover, label }: { cover: Cover; label: string }) {
  const [device, setDevice] = useState<Device | null>(null), [wanted, setWanted] = useState(false), [playing, setPlaying] = useState(false), v = useRef<HTMLVideoElement>(null), paused = useRef(false);
  const { desktop, mobile } = cover, s = device ? cover[device] : null;
  useEffect(() => {
    const q = matchMedia(WIDE), pick = () => { setPlaying(false); setDevice(q.matches ? "desktop" : "mobile"); };
    pick(); q.addEventListener("change", pick); return () => q.removeEventListener("change", pick);
  }, []);
  useEffect(() => {
    // La vidéo attend que la page soit affichée ; elle ne démarre pas seule si le visiteur économise ses données ou refuse les animations.
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (calm) { paused.current = true; return; }
    const go = () => setTimeout(() => setWanted(true), 150);
    if (document.readyState === "complete") { const t = go(); return () => clearTimeout(t); }
    addEventListener("load", go, { once: true }); return () => removeEventListener("load", go);
  }, []);
  useEffect(() => {
    const el = v.current; if (!el) return; el.muted = true;
    const io = new IntersectionObserver(([e]) => { if (paused.current) return; if (e.isIntersecting) el.play().catch(() => {}); else el.pause(); }, { threshold: .15 });
    io.observe(el); return () => io.disconnect();
  }, [wanted, s?.video]);
  const toggle = () => { const el = v.current; if (!el) { paused.current = false; setWanted(true); } else if (el.paused) { paused.current = false; el.play().catch(() => {}); } else { paused.current = true; el.pause(); } };
  const W = [640, 1080, 1600], set = (id: string) => W.map((w) => `${src(id, w)} ${w}w`).join(", "), first = mobile.poster ?? desktop.poster;
  return (
    <div className="absolute inset-0 overflow-hidden bg-noir [container-type:size]">
      {first && <picture>
        {desktop.poster && <source media={WIDE} srcSet={set(desktop.poster)} sizes="100vw" />}
        <img src={src(first, 640)} srcSet={set(first)} sizes="100vw" alt={label} fetchPriority="high" decoding="sync" className="absolute inset-0 h-full w-full object-cover object-(--m) md:object-(--d)" style={{ "--m": `${mobile.fx}% ${mobile.fy}%`, "--d": `${desktop.fx}% ${desktop.fy}%` } as CSSProperties} />
      </picture>}
      {wanted && s?.video && <video key={s.video} ref={v} src={`/video/${s.video}`} muted loop playsInline autoPlay preload="auto" aria-hidden="true" tabIndex={-1} disablePictureInPicture data-device={device} onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} style={fill(s)} className="[animation:voile_.8s_both]" />}
      {s?.video && <button type="button" onClick={toggle} aria-label={playing ? "Mettre la vidéo en pause" : "Lire la vidéo"} className="absolute bottom-2 right-2 grid size-11 place-items-center text-white opacity-45 drop-shadow transition-opacity hover:opacity-100 focus-visible:opacity-100"><Icon name={playing ? "pause" : "play"} className="size-3.5" /></button>}
    </div>
  );
}
