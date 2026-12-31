import Link from "next/link";
import type { ReactNode } from "react";
import { clearPhotos, getCategories, pickProducts, type Card, type Category } from "@/lib/shop";
import { getSettings } from "@/lib/settings";
import { avecPlacements, placesDe } from "@/lib/classement";
import type { Section } from "@/lib/section-types";
import { Icon, Img, Price } from "@/components/ui";
import { ADRESSE_3D, LIBELLE, type Boutique3D } from "@/lib/boutique-3d";
import { filled, NO_COVER, type Cover } from "@/lib/cover";
import { ProductCard } from "./card";
import { Arrivages } from "./arrivages";
import { CoverVideo } from "./cover";
import { Vitrine, type Piece } from "./vitrine";
import { Apparition } from "./motion";
import { Carousel, Newsletter } from "./section-client";

/* eslint-disable @typescript-eslint/no-explicit-any */
type C = Record<string, any>;
const THEME: Record<string, string> = { blanc: "bg-blanc", ivoire: "bg-ivoire", champagne: "bg-ivoire", nuit: "sombre bg-noir text-ivoire", noir: "sombre bg-noir text-ivoire" };
function Shell({ c, children, className = "", flush }: { c: C; children: ReactNode; className?: string; flush?: boolean }) {
  const perso = c.theme === "perso";
  const pad = (v: unknown) => (typeof v === "number" ? `${v}px` : flush ? "0px" : "clamp(4.5rem, 9vw, 8.5rem)");
  return <section className={`${perso ? "" : THEME[c.theme] ?? THEME.blanc} ${className}`} style={{ paddingTop: pad(c.padTop), paddingBottom: pad(c.padBottom), ...(perso ? { background: c.bg || undefined, color: c.fg || undefined } : {}) }}>{children}</section>;
}
function Go({ to, wa, className, children }: { to: string; wa: string; className: string; children: ReactNode }) {
  if (!to || (to === "whatsapp" && !wa)) return null;
  const href = to === "whatsapp" ? `https://wa.me/${wa}` : to;
  return href.startsWith("/") ? <Link href={href} className={className}>{children}</Link> : <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
}
const Paras = ({ text, className = "" }: { text: string; className?: string }) => <>{text.split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i} className={`whitespace-pre-line ${className}`}>{p}</p>)}</>;
function Head({ c, wa }: { c: C; wa: string }) {
  if (!c.title && !c.text) return null;
  return (
    <div data-rv="" className="mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 md:mb-14">
      <div className="max-w-2xl">{c.title && <h2 className="t2">{c.title}</h2>}{c.text && <p className="mt-4 max-w-xl opacity-80">{c.text}</p>}</div>
      {c.button && <Go to={c.link} wa={wa} className="lien mb-1">{c.button}</Go>}
    </div>
  );
}
/** Trois compositions, sans aucun défilement horizontal : grille, éditoriale (une grande pièce et quatre petites), vitrine (texte à gauche, pièces décalées à droite). */
const Row = async ({ items, c, wa }: { items: Card[]; c: C; wa: string }) => {
  if (c.layout === "vitrine" && items.length >= 2) return (
    <Shell c={c}><div className="wrap grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.75fr)] lg:gap-20">
      <div className="lg:sticky lg:top-36 lg:self-start"><span aria-hidden="true" className="mb-7 block h-px w-14 bg-or" /><h2 className="t2">{c.title}</h2>{c.text && <p className="mt-5 max-w-sm text-lg opacity-80">{c.text}</p>}{c.button && <Go to={c.link} wa={wa} className="btn btn-trait mt-9">{c.button}</Go>}</div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-8 md:gap-y-14">{items.slice(0, items.length - (items.length % 2)).map((p, i) => <li key={p.id} className={i % 2 ? "md:translate-y-16" : ""}><ProductCard p={p} sizes="(min-width: 1024px) 28vw, 46vw" /></li>)}</ul>
      <div aria-hidden="true" className="hidden md:block lg:col-span-2" />
    </div></Shell>
  );
  if (c.layout === "liste" && items.length >= 4) { const l = items.slice(0, 6), clair = new Set(await clearPhotos(l.flatMap((p) => p.image_id ?? []))); return (
    <Shell c={c}><div className="wrap"><Head c={c} wa={wa} /><div data-rv=""><Arrivages items={l.map((p) => ({ id: p.id, slug: p.slug, name: p.name, kind: p.kind, price: p.price, compare_at: p.compare_at, image_id: p.image_id, options: p.variant_count > 0, clair: clair.has(p.image_id ?? "") }))} /></div></div></Shell>); }
  const big = c.layout === "editoriale" && items.length >= 5;
  return (
    <Shell c={c}><div className="wrap"><Head c={c} wa={wa} />
      <ul data-rv="" className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6 md:gap-y-12">{(big ? items.slice(0, 5) : items).map((p, i) => (
        <li key={p.id} className={big && i === 0 ? "col-span-2 md:row-span-2" : ""}><ProductCard p={p} large={big && i === 0} sizes={big && i === 0 ? "(min-width: 768px) 46vw, 92vw" : "(min-width: 768px) 22vw, 46vw"} /></li>
      ))}</ul></div>
    </Shell>
  );
};

type RawPiece = { product?: number[]; image?: string | null; zoom?: number | null; fx?: number | null; fy?: number | null };
/** La vitrine : photographies choisies dans le gestionnaire, ou produits à prix réduit tant qu'aucune n'est choisie. */
function DefileSection({ c, items, wa }: { c: C; items: Card[]; wa: string }) {
  const raw = (c.pieces ?? []) as RawPiece[], list = raw.length ? raw.map((r) => ({ r, p: items.find((x) => x.id === r.product?.[0]) })) : items.map((p) => ({ r: {} as RawPiece, p }));
  const pieces: Piece[] = list.flatMap(({ r, p }, i) => { const image = r.image ?? p?.image_id; return image && (p || (r.image && !r.product?.length)) ? [{ key: `${i}-${image}`, href: p ? `/produit/${p.slug}` : String(c.link || "/collections").replace("whatsapp", "/collections"), name: p?.name ?? c.title, kind: p?.kind ?? "", price: p?.price ?? null, compareAt: p?.compare_at ?? null, image, zoom: r.zoom ?? 100, fx: r.fx ?? 50, fy: r.fy ?? 50, add: p?.available ? { id: p.id, slug: p.slug, options: p.variant_count > 0 } : null }] : []; });
  if (pieces.length < 4) return <Row items={items} c={{ ...c, layout: "grille" }} wa={wa} />;
  return (
    <Shell c={c} className="overflow-hidden"><div data-rv="" className="wrap mb-8 flex flex-wrap items-end justify-between gap-x-14 gap-y-3 md:mb-11"><h2 className="t2">{c.title}</h2><div className="flex max-w-md flex-wrap items-baseline gap-x-8 gap-y-2 md:max-w-none">{c.text && <p className="opacity-75">{c.text}</p>}{c.button && <Go to={c.link} wa={wa} className="lien">{c.button}</Go>}</div></div>
      <div data-rv=""><Vitrine pieces={pieces} title={c.title} /></div></Shell>
  );
}

/** Couverture vidéo : elle occupe toute la zone, bord à bord, sans texte ni bouton commercial. Le titre reste lu par les moteurs et les lecteurs d'écran. */
function CoverHero({ c, cover, brand, className = "" }: { c: C; cover: Cover; brand: string; className?: string }) {
  return (
    <section aria-label="Couverture" className={`relative h-[min(calc(100svh-var(--haut)),calc(100vw*1216/656))] min-h-96 w-full bg-noir md:h-[min(calc(100svh-var(--haut)),56.25vw)] ${className}`}>
      <h1 className="sr-only">{brand}{c.title ? ` : ${c.title}` : ""}</h1><CoverVideo cover={cover} label={`${brand}, couverture`} />
    </section>
  );
}
function Hero({ c, items, wa }: { c: C; items: Card[]; wa: string }) {
  const text = (
    <>
      <h1 className="t1 [animation:entree_.9s_var(--ease-luxe)_both]">{c.title}</h1>
      {c.text && <p className="mt-7 max-w-md text-lg opacity-85">{c.text}</p>}
      <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">{c.button && <Go to={c.link} wa={wa} className="btn btn-noir">{c.button}</Go>}{c.button2 && <Go to={c.link2} wa={wa} className="lien">{c.button2}</Go>}</div>
    </>
  );
  const h = `min(${c.height ?? 85}svh, 60rem)`;
  if (c.image) return (
    <Shell c={{ ...c, theme: "noir" }} flush className="relative isolate grid items-end">
      <Img id={c.image} alt="" sizes="100vw" priority className="absolute inset-0 -z-10 h-full w-full object-cover" /><div className="absolute inset-0 -z-10 bg-linear-to-t from-noir/85 via-noir/30 to-noir/10" />
      <div className="wrap grid content-end pb-16 pt-40" style={{ minHeight: h }}>{text}</div>
    </Shell>
  );
  const [a, b, d] = items;
  const Piece = ({ p, className, sizes, first }: { p: Card; className: string; sizes: string; first?: boolean }) => (
    <Link href={`/produit/${p.slug}`} className={`carte group block ${className}`}>
      <div className={`photo ${first ? "cadre" : "cadre-s"} aspect-square`}><Img framed id={p.image_id} alt={p.name} sizes={sizes} priority className="zoom" /></div>
      <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5"><span className="nom group-hover:text-or-fonce">{p.name}</span><Price price={p.price} className="text-sm" /></p>
    </Link>
  );
  return (
    <Shell c={c} flush>
      <div className="wrap grid items-center gap-12 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:gap-16 lg:py-14" style={{ minHeight: `min(calc(${c.height ?? 85}svh - 4.75rem), 56rem)` }}>
        <div className="max-w-2xl">{text}</div>
        {a && <div className={`grid items-end gap-4 sm:gap-6 ${b ? "grid-cols-[1.7fr_1fr]" : ""}`}>
          <Piece p={a} first className={d ? "row-span-2" : ""} sizes="(min-width: 1024px) 32vw, 60vw" />
          {b && <Piece p={b} className="" sizes="(min-width: 1024px) 19vw, 36vw" />}{d && <Piece p={d} className="" sizes="(min-width: 1024px) 19vw, 36vw" />}
        </div>}
      </div>
    </Shell>
  );
}
/** Une porte d'entrée vers un univers : la photo d'un côté, le nom de l'autre, jamais superposés. */
function Tile({ k, shape, className, dark, side }: { k: Category; shape: "grand" | "large" | "simple"; className: string; dark: boolean; side?: boolean }) {
  const big = shape !== "simple", area = k.image_clear
    ? shape === "large" ? "bottom-0 left-[38%] top-0 p-[2.5%]" : shape === "grand" ? "inset-x-0 bottom-[15%] top-[2%]" : "inset-x-0 bottom-[24%] top-[3%] max-xl:bottom-[5.75rem]"
    : shape === "large" ? "inset-y-0 right-0 w-[52%]" : shape === "grand" ? "inset-x-0 bottom-[7.5rem] top-0" : "inset-x-0 bottom-[6.75rem] top-0 lg:bottom-[6rem]";
  // Tuile seule sur sa ligne au téléphone : la photo garde un format presque carré, à droite du nom. Rien ne change au-delà.
  const phone = side ? "max-sm:!bottom-0 max-sm:!left-auto max-sm:!right-0 max-sm:!top-0 max-sm:w-[58%]" : "";
  return (
    <Link href={`/collections/${k.slug}`} className={`carte photo cadre-s group flex flex-col text-noir ${!dark ? "[--photo:#f5f2eb]" : ""} ${className}`}>
      <span className={`absolute overflow-hidden ${area} ${phone}`}><Img framed={k.image_clear} id={k.image_id} alt="" sizes={big ? "(min-width: 1024px) 40vw, 92vw" : "(min-width: 1024px) 18vw, 46vw"} className={`zoom ${k.image_clear ? "!object-contain" : ""}`} /></span>
      <span className={`relative mt-auto flex items-end justify-between gap-3 ${shape === "grand" ? "p-5 md:p-9" : shape === "large" ? "p-5 md:p-8" : "min-h-[6.75rem] p-4 lg:min-h-[6rem] md:px-5"}`}>
        <span className={shape === "large" ? "max-w-[46%]" : side ? "max-sm:max-w-[40%]" : ""}><span className={`block ${big ? "t2" : "t3 !text-[1.2rem] !tracking-[-.02em] lg:!text-[1.1rem] xl:!text-[1.2rem]"}`}>{k.name}</span><span className="mt-1 block text-sm text-pierre">{k.count} pièce{k.count > 1 ? "s" : ""}</span></span>
        {shape === "grand" && <span className="mb-1 grid size-11 flex-none place-items-center rounded-full border border-current/25 transition-colors duration-300 group-hover:border-noir group-hover:bg-noir group-hover:text-white"><Icon name="chevron" className="size-4" /></span>}
      </span>
    </Link>
  );
}
/** Les univers : une grande pièce, une large, puis les suivantes. */
function Univers({ c, cats, wa }: { c: C; cats: Category[]; wa: string }) {
  const dark = c.theme === "noir" || c.theme === "nuit", [a, b, ...rest] = cats, mosaic = cats.length === 4 || cats.length === 5;
  return (
    <Shell c={c}><div className="wrap"><Head c={c} wa={wa} />
      {mosaic ? (
        <div data-rv="" className="univers grid gap-3 md:gap-5 lg:grid-cols-[5fr_7fr]">
          <Tile k={a} dark={dark} shape="grand" className="aspect-[4/4.5] lg:aspect-auto lg:min-h-[38rem]" />
          <div className="grid gap-3 md:gap-5 lg:max-xl:grid-rows-[1fr_auto]"><Tile k={b} dark={dark} shape="large" className="aspect-[16/10] sm:aspect-[2.2/1] lg:max-xl:aspect-auto" />
            <div className={`grid grid-cols-2 gap-3 md:gap-5 ${rest.length === 3 ? "sm:grid-cols-3" : ""}`}>{rest.map((k, i) => <Tile key={k.id} k={k} dark={dark} shape="simple" side={rest.length === 3 && i === 2} className={rest.length === 3 && i === 2 ? "max-sm:col-span-2 max-sm:aspect-[16/10] sm:aspect-[4/5]" : "aspect-[4/5]"} />)}</div></div>
        </div>
      ) : <div data-rv="" className="univers grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5">{cats.map((k) => <Tile key={k.id} k={k} dark={dark} shape="simple" className="aspect-[4/5]" />)}</div>}
    </div></Shell>
  );
}
/** Entrée de la boutique 3D. Un lien ordinaire, sans préchargement : rien de la 3D n'est demandé avant le clic. */
const Ouvrir = ({ v }: { v: Boutique3D }) => <a href={ADRESSE_3D} className="btn btn-3d" data-forme={v.forme} data-style={v.style} style={{ "--b3": v.fond, "--b3t": v.texte } as React.CSSProperties}>{LIBELLE}</a>;
/** Présentation de la boutique 3D, à la place de l'ancienne section des montres : même composition. */
function Boutique({ c, v }: { c: C; v: Boutique3D }) {
  const right = c.side === "droite", alt = "La boutique Glam’Inside en 3D : comptoir, parfums en rayon et enseigne lumineuse";
  return (
    <Shell c={c}><div className={`wrap grid items-center gap-10 lg:gap-20 ${right ? "lg:grid-cols-[1.1fr_1fr]" : "lg:grid-cols-[1fr_1.1fr]"}`}>
      <div data-rv="" className={`photo cadre aspect-square ${right ? "lg:order-2" : ""}`}>{c.image ? <Img id={c.image} alt={alt} sizes="(min-width: 1024px) 45vw, 100vw" /> : <img src="/brand/boutique-3d-960.webp" srcSet="/brand/boutique-3d-640.webp 640w, /brand/boutique-3d-960.webp 960w" sizes="(min-width: 1024px) 45vw, 100vw" alt={alt} width={960} height={960} loading="lazy" decoding="async" className="h-full w-full object-cover" />}</div>
      <div data-rv="" className="max-w-xl"><h2 className="t2">{c.title}</h2><div className="mt-6 space-y-4 text-lg opacity-85"><Paras text={c.text ?? ""} /></div><div className="mt-10"><Ouvrir v={v} /></div></div>
    </div></Shell>
  );
}
function Editorial({ c, item, wa, brand, v3 }: { c: C; item?: Card; wa: string; brand?: boolean; v3?: Boutique3D }) {
  const pic = c.image ?? item?.image_id;
  const right = brand || c.side === "droite";
  return (
    <Shell c={c}><div className={`wrap grid items-center gap-10 lg:gap-20 ${pic ? (right ? "lg:grid-cols-[1.1fr_1fr]" : "lg:grid-cols-[1fr_1.1fr]") : ""}`}>
      {pic && <div data-rv="" className={`photo cadre ${brand && c.image ? "aspect-[5/6]" : "aspect-square"} ${right ? "lg:order-2" : ""}`}><Img framed={!c.image} id={pic} alt={c.image ? c.title : item!.name} sizes="(min-width: 1024px) 45vw, 100vw" /></div>}
      <div data-rv="" className="max-w-xl"><h2 className="t2">{c.title}</h2><div className="mt-6 space-y-4 text-lg opacity-85"><Paras text={c.text ?? ""} /></div>{v3 ? <div className="mt-10 flex flex-wrap gap-3 max-sm:grid max-sm:w-fit">{c.button && <Go to={c.link} wa={wa} className="btn btn-noir">{c.button}</Go>}<Ouvrir v={v3} /></div> : c.button && <Go to={c.link} wa={wa} className="btn btn-noir mt-10">{c.button}</Go>}</div>
    </div></Shell>
  );
}

/** Contenu d'une section, avec en tête les produits placés depuis leur fiche. Ils occupent les places existantes : la section ne s'allonge pas. */
async function sectionItems(s: Section, seen: number[] = []): Promise<Card[]> {
  const c = s.content as C, pins = (c.pins ?? []) as number[];
  if (!pins.length || (s.type === "promotions" && c.layout === "defile" && c.pieces?.length)) return itemsDe(s, seen);
  const p = (await pickProducts({ ids: pins })).filter((x) => x.available), base = (await itemsDe(s, [...seen, ...p.map((x) => x.id)])).filter((x) => !p.some((y) => y.id === x.id));
  return c.products?.length ? [...p, ...base] : [...p, ...base].slice(0, placesDe(c));
}
/** Produits d'une section automatique. « seen » évite de montrer deux fois le même produit sur la page. */
async function itemsDe(s: Section, seen: number[] = []): Promise<Card[]> {
  const c = s.content as C;
  if (!["products", "new", "bestsellers", "promotions", "featured"].includes(s.type)) return [];
  if (c.products?.length) { const l = await pickProducts({ ids: c.products }); return s.type === "products" && c.onlyAvailable ? l.filter((p) => p.available) : l; }
  if (s.type === "promotions" && c.layout === "defile" && c.pieces?.length) { const ids = [...new Set((c.pieces as RawPiece[]).flatMap((r) => r.product ?? []))]; return ids.length ? (await pickProducts({ ids })).filter((p) => p.available) : []; }
  const limit = c.layout === "editoriale" ? 5 : c.layout === "liste" ? 6 : c.layout === "defile" ? Math.max(6, c.limit ?? 8) : c.limit;
  return pickProducts(s.type === "products" ? { category: c.category, limit, onlyAvailable: c.onlyAvailable, exclude: seen } : { mode: s.type === "new" ? "new" : s.type === "bestsellers" ? "best" : s.type === "promotions" ? "promo" : "default", limit, onlyAvailable: s.type === "featured", exclude: seen });
}
/** Page d'accueil complète, sections résolues dans l'ordre. */
export async function RenderHome({ sections: brutes, preview }: { sections: Section[]; preview?: boolean }) {
  const { placements } = await getSettings(), sections = brutes.map((s) => avecPlacements(s, placements));
  const out: { s: Section; items: Card[] }[] = [], ready = new Map<string, Card[]>();
  // Le classement des ventes et les choix faits à la main sont réservés d'abord : les autres rangées montrent autre chose.
  const main = sections.flatMap((s) => [...((s.content as C).pins ?? []), ...((s.content as C).products ?? []), ...((s.content as C).pieces ?? []).flatMap((r: RawPiece) => r.product ?? [])]) as number[];
  for (const s of sections) if (s.type === "bestsellers" || (s.content as C).pins?.length || (s.content as C).products?.length || (s.content as C).pieces?.length) ready.set(String(s.id), await sectionItems(s, s.type === "bestsellers" ? main : []));
  const seen = [...ready.values()].flat().map((p) => p.id);
  for (const s of sections) { const items = ready.get(String(s.id)) ?? await sectionItems(s, [...seen]); seen.push(...items.map((p) => p.id)); out.push({ s, items }); }
  return <Apparition>{out.map(({ s, items }) => <div key={s.id} id={preview ? `s-${s.id}` : undefined}><RenderSection s={s} items={items} preview={preview} /></div>)}</Apparition>;
}
export async function RenderSection({ s, items: given, preview, cover }: { s: Section; items?: Card[]; preview?: boolean; cover?: Cover }) {
  const c = s.content as C, site = await getSettings(), wa = site.contact.whatsapp;
  const none = (why: string) => (preview ? <div className="border-y border-dashed border-or bg-ivoire px-6 py-8 text-center text-sm">« {s.name} » n&apos;apparaît pas sur le site : {why}</div> : null);
  switch (s.type) {
    case "hero": {
      const cv = cover ?? site.cover ?? NO_COVER, d = cv.enabled && !c.image && filled(cv.desktop), m = cv.enabled && !c.image && filled(cv.mobile), name = site.brand.name;
      if (d && m) return <CoverHero c={c} cover={cv} brand={name} />;
      const plain = <Hero c={c} wa={wa} items={c.products?.length && !c.image ? await pickProducts({ ids: c.products.slice(0, 3) }) : []} />;
      // Un seul appareil a sa vidéo : l'autre garde la bannière aux produits.
      return d ? <><CoverHero c={c} cover={cv} brand={name} className="max-md:hidden" /><div className="md:hidden">{plain}</div></> : m ? <><CoverHero c={c} cover={cv} brand={name} className="md:!hidden" /><div className="max-md:hidden">{plain}</div></> : plain;
    }
    case "carousel": return c.slides?.length ? <Shell c={c} flush><Carousel slides={c.slides} height={c.height ?? 75} wa={wa} /></Shell> : none("ajoutez au moins une vue.");
    case "products": case "new": case "bestsellers": case "promotions": case "featured": {
      const items = given ?? (await sectionItems(s));
      // Un classement d'un ou deux produits n'apprend rien au visiteur : il attend trois meilleures ventes.
      if (s.type === "bestsellers" && !c.products?.length && !c.pins?.length && items.length < 3) return none("il faut au moins trois produits déjà vendus.");
      if (c.layout === "defile" && (items.length || c.pieces?.length)) return <DefileSection c={c} items={items} wa={wa} />;
      return items.length ? <Row items={items} c={c} wa={wa} /> : none(s.type === "bestsellers" ? "aucune vente enregistrée pour l'instant." : "aucun produit ne correspond.");
    }
    case "categories": { const all = await getCategories(), flat = all.flatMap((k) => [k, ...k.children]); const cats = c.categories?.length ? (c.categories as number[]).map((id) => flat.find((k) => k.id === id)).filter((k) => !!k) : all; return cats.length ? <Univers c={c} cats={cats as Category[]} wa={wa} /> : none("aucune catégorie active ne contient de produit."); }
    case "boutique3d": return site.boutique3d.actif && site.boutique3d.vitrine ? <Boutique c={c} v={site.boutique3d} /> : none("la boutique 3D ou sa section est désactivée, dans Sections, onglet « Boutique 3D ».");
    case "brand": case "editorial": return <Editorial c={c} wa={wa} brand={s.type === "brand"} v3={s.type === "brand" && site.boutique3d.actif && site.boutique3d.maison ? site.boutique3d : undefined} item={!c.image && c.products?.length ? (await pickProducts({ ids: c.products.slice(0, 1) }))[0] : undefined} />;
    case "gallery": return c.images?.length ? <Shell c={c}><div className="wrap"><Head c={c} wa={wa} /><ul className="columns-2 gap-4 md:columns-3 md:gap-6">{c.images.map((m: C, i: number) => <li key={i} className="mb-4 break-inside-avoid md:mb-6"><figure><div className={`photo ${i % 3 ? "cadre-s" : "cadre"}`} style={{ aspectRatio: i % 2 ? "1" : "4/5" }}>{m.link ? <Go to={m.link} wa={wa} className="block h-full"><Img id={m.image} alt={m.caption} sizes="(min-width:768px) 30vw, 48vw" /></Go> : <Img id={m.image} alt={m.caption} sizes="(min-width:768px) 30vw, 48vw" />}</div>{m.caption && <figcaption className="mt-2 text-sm opacity-75">{m.caption}</figcaption>}</figure></li>)}</ul></div></Shell> : none("ajoutez des images.");
    case "testimonials": { const items = (c.items ?? []).filter((t: C) => t.quote); return items.length ? <Shell c={c}><div className="wrap"><Head c={c} wa={wa} /><ul className="grid gap-x-12 gap-y-12 md:grid-cols-3">{items.map((t: C, i: number) => <li key={i}><figure><blockquote className="font-display text-2xl leading-relaxed">« {t.quote} »</blockquote>{t.author && <figcaption className="mt-4 text-sm opacity-75">{t.author}</figcaption>}</figure></li>)}</ul></div></Shell> : none("ajoutez de vrais avis de clients."); }
    case "newsletter": return <Shell c={c}><div className="wrap grid items-end gap-10 lg:grid-cols-2 lg:gap-20"><div><h2 className="t2">{c.title}</h2>{c.text && <p className="mt-4 max-w-md opacity-80">{c.text}</p>}</div><Newsletter label={c.button || "S'inscrire"} /></div></Shell>;
    case "banners": return c.items?.length ? <Shell c={c}><ul className={`wrap grid gap-4 md:gap-6 ${["", "", "md:grid-cols-2", "md:grid-cols-3"][c.items.length]}`}>{c.items.map((b: C, i: number) => <li key={i}><Go to={b.link || "/collections"} wa={wa} className="carte group relative isolate block aspect-[16/11] overflow-hidden bg-noir text-ivoire cadre-s"><Img id={b.image} alt="" sizes="(min-width:768px) 48vw, 100vw" className="zoom absolute inset-0 -z-10 h-full w-full object-cover" /><span className="absolute inset-0 -z-10 bg-linear-to-t from-noir/80 to-transparent" /><span className="t3 absolute bottom-0 p-6 md:p-8">{b.title}</span></Go></li>)}</ul></Shell> : none("ajoutez une bannière.");
    case "reassurance": return c.items?.length ? <Shell c={{ padTop: 0, padBottom: 0, ...Object.fromEntries(Object.entries(c).filter(([, v]) => v !== null)) }} flush className="border-y border-current/12"><ul className="wrap grid divide-y divide-current/12 md:grid-flow-col md:auto-cols-fr md:divide-x md:divide-y-0">{c.items.map((x: C, i: number) => <li key={i} className="py-6 md:px-8 md:py-9 md:first:pl-0"><h2 className="font-medium">{x.title}</h2>{x.text && <p className="text-[.9375rem] opacity-75">{x.text}</p>}</li>)}</ul></Shell> : none("ajoutez un engagement.");
    default: return null;
  }
}
