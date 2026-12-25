import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSettings } from "@/lib/settings";
import { getZones } from "@/lib/shop";
import { formatPrice } from "@/lib/pricing";
export const revalidate = 300;
export const generateStaticParams = async () => [];
type P = { params: Promise<{ slug: string }> };
const load = async (p: P["params"]) => { const { slug } = await p, pages = (await getSettings()).pages; return Object.hasOwn(pages, slug) ? { slug, ...pages[slug] } : null; };
export async function generateMetadata({ params }: P): Promise<Metadata> { const p = await load(params); return p ? { title: p.title, alternates: { canonical: `/infos/${p.slug}` } } : {}; }
export default async function Page({ params }: P) {
  const p = await load(params); if (!p) notFound();
  const zones = p.slug === "livraison" ? await getZones() : [];
  return (
    <article className="wrap py-14 md:py-24"><h1 className="t1">{p.title}</h1>
      <div className="mt-12 max-w-2xl space-y-6 text-lg">{p.body.split(/\n{2,}/).map((b, i) => { const [h, ...r] = b.split("\n"); return r.length && h.length < 60 && !/[.!?:]$/.test(h) ? <section key={i}><h2 className="t3 mb-2 mt-10">{h}</h2><p className="whitespace-pre-line">{r.join("\n")}</p></section> : <p key={i} className="whitespace-pre-line">{b}</p>; })}</div>
      {zones.length > 0 && <table className="mt-14 w-full max-w-3xl text-left"><caption className="t3 pb-5 text-left">Zones et tarifs</caption><thead className="border-b border-noir/30 text-sm"><tr><th className="py-3 font-medium">Zone</th><th className="py-3 font-medium">Délai</th><th className="py-3 text-right font-medium">Frais</th></tr></thead><tbody className="divide-y divide-trait">{zones.map((z) => <tr key={z.id} className="align-top"><td className="py-4 pr-4">{z.name}{z.areas.length > 0 && <span className="block text-sm text-pierre">{z.areas.join(", ")}</span>}</td><td className="py-4 pr-4">{z.delay || "À convenir"}</td><td className="py-4 text-right tabular-nums">{z.onCall ? "Confirmés par téléphone" : z.fee ? formatPrice(z.fee) : "Offerte"}{z.freeFrom && z.fee ? <span className="block text-sm text-pierre">offerte dès {formatPrice(z.freeFrom)}</span> : null}</td></tr>)}</tbody></table>}
    </article>
  );
}
