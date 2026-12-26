import type { ReactNode } from "react";
import Link from "next/link";
import { BRAND_ICONS } from "@/lib/brand-icons";
import { formatPrice } from "@/lib/pricing";

/** « framed » : rendu carré, cadré sur le produit. Sinon la photographie entière. */
export const src = (id: string, w: number, framed = false) => `/media/${id}/${framed ? "d" : ""}${w}`;
const W = [320, 640, 1080, 1600];
export function Img({ id, alt, sizes, priority, className = "", fit, framed }: { id: string | null | undefined; alt: string; sizes: string; priority?: boolean; className?: string; fit?: "contain"; framed?: boolean }) {
  if (!id) return <Sans className={className} />;
  return (
    // Les déclinaisons WebP sont produites et mises en cache par notre propre route /media.
    <img src={src(id, 640, framed)} srcSet={W.map((w) => `${src(id, w, framed)} ${w}w`).join(", ")} sizes={sizes} alt={alt} width={800} height={800}
      loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding={priority ? "sync" : "async"} className={className} style={fit ? { objectFit: fit } : undefined} />
  );
}
function Sans({ className }: { className: string }) {
  return <span className={`grid h-full w-full place-items-center bg-champagne/60 ${className}`}><img src="/brand/mark.png" alt="" width={259} height={182} loading="lazy" className="!h-auto !w-20 opacity-50" /></span>;
}
export function Price({ price, compareAt, className = "" }: { price: number; compareAt?: number | null; className?: string }) {
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2.5 tabular-nums ${className}`}>
      <span className="sr-only">Prix : </span><span>{formatPrice(price)}</span>
      {compareAt ? <><span className="sr-only">, au lieu de </span><s className="text-[.86em] opacity-60">{formatPrice(compareAt)}</s></> : null}
    </span>
  );
}
/** Couleurs des étiquettes : palette de la maison, ou couleur libre avec un texte toujours lisible. */
export const TONES: Record<string, { label: string; bg: string }> = { noir: { label: "Noir", bg: "#0a0a0a" }, blanc: { label: "Blanc", bg: "#ffffff" }, champagne: { label: "Or", bg: "#d9bf7f" }, ivoire: { label: "Ivoire", bg: "#f7f4ed" }, beige: { label: "Beige", bg: "#dccfb8" }, gris: { label: "Gris", bg: "#d6d6d4" }, bordeaux: { label: "Bordeaux", bg: "#5a1a26" }, rose: { label: "Rose discret", bg: "#ecd5d2" } };
const light = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export function toneStyle(tone: string) { const bg = /^#[0-9a-f]{6}$/i.test(tone) ? tone : (TONES[tone] ?? TONES.noir).bg, l = light(bg); return { background: bg, color: l > 0.19 ? "#0a0a0a" : "#ffffff", boxShadow: l > 0.82 ? "inset 0 0 0 1px #ddd8ce" : undefined }; }
export const Badge = ({ tone, children, small }: { tone: string; children: ReactNode; small?: boolean }) => <span className={`inline-block whitespace-nowrap rounded-[.2rem] rounded-br-[.55rem] rounded-tl-[.55rem] font-medium leading-snug ${small ? "px-2 py-0.5 text-[.6875rem]" : "px-3 py-1 text-xs"}`} style={toneStyle(tone)}>{children}</span>;

const P: Record<string, ReactNode> = {
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>, bag: <><path d="M5 8.5h14l-.8 11.5H5.8z" /><path d="M8.8 8.5V7a3.2 3.2 0 0 1 6.4 0v1.5" /></>,
  sliders: <><path d="M3.500 7.500h9M18.500 7.500h2M3.500 16.500h2M11.500 16.500h9" /><circle cx="15.500" cy="7.500" r="2.600" /><circle cx="8.500" cy="16.500" r="2.600" /></>, save: <><ellipse cx="12" cy="6" rx="7.500" ry="2.800" /><path d="M4.500 6v12c0 1.550 3.350 2.800 7.500 2.800s7.500-1.250 7.500-2.800V6M4.500 12c0 1.550 3.350 2.800 7.500 2.800s7.500-1.250 7.500-2.800" /></>, menu: <path d="M3.5 8h17M3.5 16h17" />, close: <path d="m5 5 14 14M19 5 5 19" />, chevron: <path d="m9 5 7 7-7 7" />, down: <path d="m5 9 7 7 7-7" />, up: <path d="m5 15 7-7 7 7" />, left: <path d="m15 5-7 7 7 7" />,
  play: <path d="M7.500 4.800v14.400L19 12z" fill="currentColor" />, pause: <path d="M8.500 5v14M15.500 5v14" strokeWidth="2.600" />, laptop: <><path d="M5 5.500h14v10H5z" /><path d="M2.500 19h19" /></>, mobile: <><rect x="7" y="3" width="10" height="18" rx="2.200" /><path d="M11 18h2" /></>, film: <><path d="M3.500 5.500h17v13h-17z" /><path d="M7.500 5.500v13M16.500 5.500v13M3.500 9.800h4M3.500 14.200h4M16.500 9.800h4M16.500 14.200h4" /></>,
  upload: <path d="M12 15.500V4.500M7.500 9 12 4.500 16.500 9M4.500 15.500v4h15v-4" />, plus: <path d="M12 5v14M5 12h14" />, minus: <path d="M5 12h14" />, check: <path d="m4.5 12.5 5 5 10-11" />, trash: <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 10.5v5.5M14 10.5v5.5" />,
  edit: <path d="M4.5 19.5h4L19 9l-4-4L4.5 15.5zM12.5 7.500l4 4" />, copy: <><path d="M8.500 8.500h11v11h-11z" /><path d="M15.500 8.500v-4h-11v11h4" /></>, eye: <><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" /><circle cx="12" cy="12" r="2.800" /></>,
  phone: <path d="M6 3.500h3.500l1.500 4-2 1.800a12 12 0 0 0 5.700 5.700l1.800-2 4 1.500V18a2.500 2.500 0 0 1-2.700 2.500C10.500 20 4 13.500 3.500 6.200A2.500 2.500 0 0 1 6 3.500z" />, mail: <path d="M3.500 6h17v12.500h-17zM3.500 7l8.500 6.500L20.500 7" />,
  pin: <><path d="M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z" /><circle cx="12" cy="9.500" r="2.500" /></>, truck: <><path d="M2.500 6h11.500v10.500H2.500zM14 10h4l3.500 3.500v3H14z" /><circle cx="7" cy="17.500" r="1.800" /><circle cx="17.500" cy="17.500" r="1.800" /></>,
  grid: <path d="M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z" />, receipt: <path d="M5.500 3.500h13v17l-2.200-1.500-2.200 1.500-2.100-1.500-2.100 1.500-2.200-1.500-2.200 1.500zM9 8.500h6M9 12.500h6" />, box: <path d="m12 3 8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9" />,
  folder: <path d="M3.500 6h6l2 2.500h9v10.500h-17z" />, percent: <><path d="M3.500 7.500h17v3.200a1.800 1.800 0 0 0 0 3.600v3.200h-17v-3.200a1.800 1.800 0 0 0 0-3.600z" /><path d="M14 7.500v1.700M14 11.200v1.600M14 14.800v2.700" /><path d="M6.800 10.800h4M6.800 14h2.600" /></>, tag: <><path d="M3.500 11.500v-8h8l9 9-8 8z" /><circle cx="7.800" cy="7.800" r="1.300" /></>, layout: <path d="M3.500 4.500h17v5h-17zM3.500 13h7.500v6.500H3.500zM14 13h6.500v6.500H14z" />,
  gear: <><circle cx="12" cy="12" r="3.100" /><path d="M10.300 3.600h3.400l.5 2.300 1.600.9 2.200-.7 1.700 2.900-1.700 1.600v1.800l1.700 1.600-1.700 2.900-2.200-.7-1.600.9-.5 2.300h-3.400l-.5-2.300-1.600-.9-2.200.7-1.700-2.900 1.700-1.600v-1.800L4.300 9l1.700-2.900 2.200.7 1.600-.9z" /></>, layers: <><path d="m12 3.500 8.500 4.300L12 12 3.500 7.800z" /><path d="m3.500 12 8.500 4.300 8.500-4.300M3.500 16.200l8.500 4.300 8.500-4.300" /></>, clock: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7.300V12l3.200 2" /></>, users: <><circle cx="9" cy="8.500" r="3.500" /><path d="M2.800 19.500c.4-3.600 2.900-5.500 6.200-5.500s5.800 1.900 6.200 5.500M15.500 5.300a3.500 3.500 0 0 1 0 6.400M17.300 14.300c2.200.6 3.600 2.300 3.900 5.200" /></>, shield: <><path d="M12 3.500 5 6v5.500c0 4.300 2.900 7.300 7 9 4.100-1.700 7-4.700 7-9V6z" /><path d="m9 11.800 2.200 2.200 4-4.200" /></>, share: <><circle cx="6.500" cy="12" r="2.500" /><circle cx="17" cy="6.500" r="2.500" /><circle cx="17" cy="17.500" r="2.500" /><path d="m8.800 10.900 6-3.200M8.800 13.100l6 3.200" /></>, out: <path d="M14 4.500H5v15h9M10 12h10.500M17 8.500l3.500 3.500-3.500 3.500" />, external: <path d="M13 4.500h6.500V11M19.500 4.500 11 13M9.500 5.500h-5v14h14v-5" />, print: <path d="M7 8.500v-5h10v5M7 16.500H3.500v-8h17v8H17M7 14h10v6.500H7z" />, star: <path d="m12 4 2.400 5.200 5.600.6-4.200 3.900 1.200 5.600-5-2.900-5 2.900 1.200-5.600L4 9.800l5.600-.6z" />, image: <><path d="M3.500 4.500h17v15h-17zM3.500 16l5-5 4 4 2.500-2.500 5.500 5.500" /><circle cx="15.500" cy="8.800" r="1.400" /></>,
};
export const Icon = ({ name, className = "size-5" }: { name: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>
);
export const SOCIAL_ICONS = [...Object.keys(BRAND_ICONS), "link"];
/** Logo de marque d'origine, dans sa couleur. « link » : adresse libre, sans marque. */
export function SocialIcon({ name, className = "size-6", plain }: { name: string; className?: string; plain?: boolean }) {
  const b = BRAND_ICONS[name];
  if (!b) return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.400" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1" /></svg>;
  return <svg viewBox="0 0 24 24" className={className} fill={plain ? "currentColor" : b.color} stroke={name === "snapchat" && !plain ? "#0a0a0a" : "none"} strokeWidth=".6" aria-hidden="true"><path d={b.path} /></svg>;
}
export function Crumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="Fil d'Ariane" className="text-sm text-pierre"><ol className="flex flex-wrap items-center gap-x-2">
      {items.map((c, i) => <li key={i} className="flex items-center gap-x-2">{i > 0 && <span aria-hidden="true">/</span>}{c.href ? <Link href={c.href} className="hover:text-noir hover:underline">{c.name}</Link> : <span aria-current="page">{c.name}</span>}</li>)}
    </ol></nav>
  );
}
