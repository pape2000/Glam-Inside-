"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { flushPixels, track } from "./track";

type Pixel = { provider: string; pixel_id: string; events: string[] };
const load = (src: string) => { const s = document.createElement("script"); s.async = true; s.src = src; document.head.append(s); };
/* eslint-disable @typescript-eslint/no-explicit-any */
function boot(pixels: Pixel[]) {
  const w = window as any;
  if (w.__giPixels) return;
  w.__giPixels = pixels;
  for (const p of pixels) {
    if (p.provider === "meta" && !w.fbq) { const f: any = (w.fbq = (...a: unknown[]) => (f.callMethod ? f.callMethod(...a) : f.queue.push(a))); w._fbq = f; f.push = f; f.loaded = true; f.version = "2.0"; f.queue = []; load("https://connect.facebook.net/fr_FR/fbevents.js"); }
    if (p.provider === "meta") { w.fbq("init", p.pixel_id); w.fbq("track", "PageView"); }
    if (p.provider === "tiktok") {
      const t: any = (w.ttq = w.ttq ?? []); w.TiktokAnalyticsObject = "ttq";
      for (const m of ["page", "track", "identify", "load", "ready"]) t[m] ??= (...a: unknown[]) => t.push([m, ...a]);
      t._i = t._i ?? {}; t._i[p.pixel_id] = []; t._t = t._t ?? {}; t._t[p.pixel_id] = Date.now(); t._o = t._o ?? {};
      load(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(p.pixel_id)}&lib=ttq`); t.page();
    }
    if (p.provider === "snapchat") { if (!w.snaptr) { const f: any = (w.snaptr = (...a: unknown[]) => (f.handleRequest ? f.handleRequest(...a) : f.queue.push(a))); f.queue = []; load("https://sc-static.net/scevent.min.js"); } w.snaptr("init", p.pixel_id); w.snaptr("track", "PAGE_VIEW"); }
    if (p.provider === "google") { w.dataLayer = w.dataLayer ?? []; w.gtag = function () { w.dataLayer.push(arguments); }; load(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(p.pixel_id)}`); w.gtag("js", new Date()); w.gtag("config", p.pixel_id); }
  }
  flushPixels();
}
export function Analytics({ pixels }: { pixels: Pixel[] }) {
  const path = usePathname(), [ask, setAsk] = useState(false);
  useEffect(() => { track("page_view"); }, [path]);
  useEffect(() => { const t = setInterval(() => document.visibilityState === "visible" && track("ping"), 45_000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (!pixels.length) return;
    let c: string | null = null; try { c = localStorage.getItem("gi_accord"); } catch {}
    if (c === "oui") boot(pixels); else if (c !== "non") setAsk(true);
  }, [pixels]);
  const answer = (v: "oui" | "non") => { try { localStorage.setItem("gi_accord", v); } catch {} setAsk(false); if (v === "oui") boot(pixels); };
  if (!ask) return null;
  return (
    <section aria-label="Cookies publicitaires" className="no-print fixed inset-x-4 bottom-4 z-40 max-w-md cadre-s bg-noir p-6 text-ivoire shadow-2xl sm:left-6 sm:right-auto">
      <p className="text-sm">Acceptez-vous que nos partenaires publicitaires mesurent votre visite ? Le site fonctionne de la même façon si vous refusez.</p>
      <div className="mt-4 flex gap-3"><button className="btn btn-noir !min-h-11 !px-5 flex-1" onClick={() => answer("oui")}>Accepter</button><button className="btn btn-trait !min-h-11 !px-5 flex-1 hover:!bg-ivoire hover:!text-noir" onClick={() => answer("non")}>Refuser</button></div>
    </section>
  );
}
export function Live() {
  const [v, setV] = useState<{ count: number; simulated: boolean } | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>, stop = false;
    const run = async () => { if (document.visibilityState !== "visible") { document.addEventListener("visibilitychange", run, { once: true }); return; } const d = await fetch("/api/live").then((r) => r.json()).catch(() => null); if (stop) return; if (d?.show) { setV(d); t = setTimeout(run, Math.max(10, d.interval) * 1000); } };
    t = setTimeout(run, 2500); return () => { stop = true; clearTimeout(t); document.removeEventListener("visibilitychange", run); };
  }, []);
  if (!v || v.count < 1) return null;
  return <p className="flex items-center gap-2 text-sm"><span className="size-2 rounded-full bg-or-clair" aria-hidden="true" />{v.count} {v.count > 1 ? "personnes visitent" : "personne visite"} la boutique{v.simulated && <span className="opacity-70">(démonstration)</span>}</p>;
}
