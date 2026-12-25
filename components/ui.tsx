import type { ReactNode } from "react";
import Link from "next/link";
import { formatPrice } from "@/lib/pricing";

export const src = (id: string, w: number) => `/media/${id}/${w}`;
const W = [320, 640, 1080, 1600];
export function Img({ id, alt, sizes, priority, className = "", fit }: { id: string | null | undefined; alt: string; sizes: string; priority?: boolean; className?: string; fit?: "contain" }) {
  if (!id) return <Sans className={className} />;
  return (
    // Les déclinaisons WebP sont produites et mises en cache par notre propre route /media.
    <img src={src(id, 640)} srcSet={W.map((w) => `${src(id, w)} ${w}w`).join(", ")} sizes={sizes} alt={alt} width={800} height={800}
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
const TONES: Record<string, string> = { champagne: "bg-or-clair text-noir", noir: "bg-noir text-ivoire", ivoire: "bg-ivoire text-noir ring-1 ring-trait", nuit: "bg-noir text-ivoire", bordeaux: "bg-ivoire text-noir ring-1 ring-trait" };
export const Badge = ({ tone, children }: { tone: string; children: ReactNode }) => <span className={`inline-block rounded-[.25rem] rounded-tl-lg rounded-br-lg px-2.5 py-1 text-xs font-medium ${TONES[tone] ?? TONES.champagne}`}>{children}</span>;

const P: Record<string, ReactNode> = {
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>, bag: <><path d="M5 8.5h14l-.8 11.5H5.8z" /><path d="M8.8 8.5V7a3.2 3.2 0 0 1 6.4 0v1.5" /></>,
  menu: <path d="M3.5 8h17M3.5 16h17" />, close: <path d="m5 5 14 14M19 5 5 19" />, chevron: <path d="m9 5 7 7-7 7" />, down: <path d="m5 9 7 7 7-7" />, up: <path d="m5 15 7-7 7 7" />, left: <path d="m15 5-7 7 7 7" />,
  play: <path d="M7.500 4.800v14.400L19 12z" fill="currentColor" />, pause: <path d="M8.500 5v14M15.500 5v14" strokeWidth="2.600" />, laptop: <><path d="M5 5.500h14v10H5z" /><path d="M2.500 19h19" /></>, mobile: <><rect x="7" y="3" width="10" height="18" rx="2.200" /><path d="M11 18h2" /></>, film: <><path d="M3.500 5.500h17v13h-17z" /><path d="M7.500 5.500v13M16.500 5.500v13M3.500 9.800h4M3.500 14.200h4M16.500 9.800h4M16.500 14.200h4" /></>,
  plus: <path d="M12 5v14M5 12h14" />, minus: <path d="M5 12h14" />, check: <path d="m4.5 12.5 5 5 10-11" />, trash: <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 10.5v5.5M14 10.5v5.5" />,
  edit: <path d="M4.5 19.5h4L19 9l-4-4L4.5 15.5zM12.5 7.500l4 4" />, copy: <><path d="M8.500 8.500h11v11h-11z" /><path d="M15.500 8.500v-4h-11v11h4" /></>, eye: <><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" /><circle cx="12" cy="12" r="2.800" /></>,
  phone: <path d="M6 3.500h3.500l1.500 4-2 1.800a12 12 0 0 0 5.700 5.700l1.800-2 4 1.500V18a2.500 2.500 0 0 1-2.700 2.500C10.500 20 4 13.500 3.500 6.200A2.500 2.500 0 0 1 6 3.500z" />, mail: <path d="M3.500 6h17v12.500h-17zM3.500 7l8.500 6.500L20.500 7" />,
  pin: <><path d="M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z" /><circle cx="12" cy="9.500" r="2.500" /></>, truck: <><path d="M2.500 6h11.500v10.500H2.500zM14 10h4l3.500 3.500v3H14z" /><circle cx="7" cy="17.500" r="1.800" /><circle cx="17.500" cy="17.500" r="1.800" /></>,
  grid: <path d="M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z" />, receipt: <path d="M5.500 3.500h13v17l-2.200-1.500-2.200 1.500-2.100-1.500-2.100 1.500-2.200-1.500-2.200 1.500zM9 8.500h6M9 12.500h6" />, box: <path d="m12 3 8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9" />,
  folder: <path d="M3.500 6h6l2 2.500h9v10.500h-17z" />, percent: <><path d="m18.500 5.500-13 13" /><circle cx="7.500" cy="7.500" r="2.500" /><circle cx="16.500" cy="16.500" r="2.500" /></>, tag: <><path d="M3.500 11.500v-8h8l9 9-8 8z" /><circle cx="7.800" cy="7.800" r="1.300" /></>, layout: <path d="M3.500 4.500h17v5h-17zM3.500 13h7.500v6.500H3.500zM14 13h6.500v6.500H14z" />,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200" /></>, out: <path d="M14 4.500H5v15h9M10 12h10.500M17 8.500l3.500 3.500-3.500 3.500" />, external: <path d="M13 4.500h6.500V11M19.500 4.500 11 13M9.500 5.500h-5v14h14v-5" />, print: <path d="M7 8.500v-5h10v5M7 16.500H3.500v-8h17v8H17M7 14h10v6.500H7z" />, star: <path d="m12 4 2.400 5.200 5.600.6-4.200 3.900 1.200 5.600-5-2.900-5 2.900 1.200-5.600L4 9.800l5.600-.6z" />, image: <><path d="M3.500 4.500h17v15h-17zM3.500 16l5-5 4 4 2.500-2.500 5.500 5.500" /><circle cx="15.500" cy="8.800" r="1.400" /></>,
};
export const Icon = ({ name, className = "size-5" }: { name: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>
);
const S: Record<string, ReactNode> = {
  instagram: <><rect x="4" y="4" width="16" height="16" rx="4.500" /><circle cx="12" cy="12" r="3.600" /><path d="M16.600 7.400h.01" strokeWidth="2.200" /></>,
  facebook: <path d="M14 20.500V13h2.600l.5-3H14V8.300c0-1 .4-1.700 1.800-1.700h1.400V4c-.4 0-1.200-.1-2.100-.1-2.500 0-4.100 1.500-4.100 4.100v2H8.200v3H11v7.500" />,
  tiktok: <path d="M13.500 3.800v11.400a3.300 3.300 0 1 1-3.300-3.300M13.500 3.800c.3 2.700 2.200 4.500 5 4.700" />,
  youtube: <><rect x="3" y="6" width="18" height="12" rx="3.500" /><path d="m10.500 9.500 4 2.500-4 2.500z" /></>,
  pinterest: <><circle cx="12" cy="12" r="8.500" /><path d="m10 19 2-8.500M9 12.200c-1.400-3.300 1-5.200 3.300-5.200 2.500 0 4 1.800 3.500 4.300-.5 2.700-3.300 3.700-4.500 1.600" /></>,
  snapchat: <path d="M12 3.800c2.600 0 4 1.900 4 4.300v2.200l1.700.4-1.400 1.500c.7 1.700 1.900 2.600 3.500 3-.6 1-1.700 1-2.600 1.300l-.5 1.300c-1.700-.4-2.500.2-3.300 1-.9.800-1.900.8-2.800 0-.8-.8-1.600-1.400-3.300-1l-.5-1.300c-.9-.3-2-.3-2.600-1.300 1.600-.4 2.800-1.300 3.500-3l-1.400-1.500 1.700-.4V8.100c0-2.400 1.400-4.300 4-4.300z" />,
  x: <path d="M4.500 4.500 19.500 19.500M19 4.500 5 19.500" />, whatsapp: <><path d="m4 20 1.200-4A8.300 8.300 0 1 1 8.300 19z" /><path d="M9 8.800c0 3.300 2.900 6.200 6.200 6.200.6-.4.800-1 .8-1.500l-2-.9-.9 1a6 6 0 0 1-2.700-2.700l1-.9-.9-2c-.6 0-1.200.2-1.500.8z" /></>, link: <path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1" />,
};
export const SOCIAL_ICONS = Object.keys(S);
export const SocialIcon = ({ name, className = "size-6" }: { name: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{S[name] ?? S.link}</svg>
);
export function Crumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="Fil d'Ariane" className="text-sm text-pierre"><ol className="flex flex-wrap items-center gap-x-2">
      {items.map((c, i) => <li key={i} className="flex items-center gap-x-2">{i > 0 && <span aria-hidden="true">/</span>}{c.href ? <Link href={c.href} className="hover:text-noir hover:underline">{c.name}</Link> : <span aria-current="page">{c.name}</span>}</li>)}
    </ol></nav>
  );
}
