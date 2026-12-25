import Link from "next/link";
import { Donut, Gauge, OrdersBars, Revenue, Top, Traffic } from "@/components/admin/charts";
import { Empty, Head, Panel } from "@/components/admin/ui";
import { Icon } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { GROUPS, groupOf, type Group } from "@/lib/order-status";
import { formatPrice } from "@/lib/pricing";
import { overview, parseRange, PERIODS, setupState } from "@/lib/stats";

const num = (n: number) => new Intl.NumberFormat("fr-FR").format(n), iso = (d: Date) => d.toISOString().slice(0, 10), day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
function Stat({ label, value, now, before, href, hint, big, live }: { label: string; value: string; now?: number | null; before?: number | null; href?: string; hint?: string; big?: boolean; live?: boolean }) {
  const d = now != null && before ? Math.round(((now - before) / before) * 100) : null;
  const body = <><p className="flex items-center gap-2 text-[.9375rem] text-pierre">{live && <span className="size-2 rounded-full bg-ok" />}{label}</p><p className={`mt-1 font-display leading-tight tabular-nums ${big ? "text-[2.6rem]" : "text-[1.9rem]"}`}>{value}</p><p className="mt-1 text-sm text-pierre">{d !== null ? <><span className={d > 0 ? "font-medium text-ok" : d ? "font-medium text-alerte" : ""}>{d > 0 ? "+" : ""}{num(d)} %</span> sur la période précédente</> : hint ?? "Pas de période comparable"}</p></>;
  const cls = `block rounded-xl border border-trait bg-white p-5 ${big ? "sm:col-span-2 md:p-7" : ""}`;
  return href ? <Link href={href} className={`${cls} transition-colors hover:border-or`}>{body}</Link> : <div className={cls}>{body}</div>;
}
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const a = await requireAdmin(), sp = await searchParams, r = parseRange(sp), [d, setup] = await Promise.all([overview(r), setupState()]);
  const { cur: c, prev: p } = d, q = `du=${iso(r.from)}&au=${iso(new Date(+r.to - 1))}`, groups = (["todo", "done", "closed"] as Group[]).map((g) => ({ key: g, name: g === "todo" ? "À traiter" : `${GROUPS[g]}s`, value: d.statuses.filter((x) => groupOf(x.status) === g).reduce((n, x) => n + x.n, 0) })).filter((x) => x.value);
  const none = (title: string, text: string, icon: string) => <Empty title={title} text={text} icon={icon} />;
  const todo = [!setup.zones && { t: "Créez une zone de livraison", x: "Sans zone active, vos clients ne peuvent pas valider leur commande.", h: "/admin/livraison", l: "Ajouter une zone" }, !!setup.zones && !setup.priced && { t: "Ajoutez vos tarifs de livraison", x: "Pour l'instant, les frais sont convenus par téléphone après chaque commande.", h: "/admin/livraison", l: "Fixer les tarifs" }, setup.photos > 0 && { t: `Rapatriez ${num(setup.photos)} photographies`, x: "Elles sont encore hébergées par Ecwid. Copiez-les avant de résilier votre abonnement.", h: "/admin/produits/import", l: "Rapatrier" }].filter((x) => !!x);
  return (
    <>
      <Head title={`Bonjour, ${a.name.split(" ")[0]}`} text={`Du ${day(r.from)} au ${day(new Date(+r.to - 1))}. Chiffres tirés des commandes et des visites enregistrées.`}>
        <div className="flex w-full min-w-0 flex-col items-start gap-3 lg:w-auto lg:items-end"><nav aria-label="Période" className="onglets max-w-full rounded-lg border border-trait bg-white p-1">{PERIODS.map(([k, l]) => <Link key={k} href={k === "perso" ? `/admin?periode=perso&${q}` : `/admin?periode=${k}`} scroll={false} aria-current={r.key === k ? "true" : undefined} className="flex min-h-10 items-center rounded-md px-3.5 text-[.9375rem] text-pierre hover:text-noir aria-[current=true]:bg-noir aria-[current=true]:text-white">{l}</Link>)}</nav>
          {r.key === "perso" && <form className="flex flex-wrap items-center gap-2"><input type="hidden" name="periode" value="perso" /><input type="date" name="du" aria-label="Du" required defaultValue={iso(r.from)} className="champ !min-h-11 !w-auto" /><span>au</span><input type="date" name="au" aria-label="Au" required defaultValue={iso(new Date(+r.to - 1))} className="champ !min-h-11 !w-auto" /><button className="abtn">Appliquer</button></form>}</div>
      </Head>
      {todo.length > 0 && <ul className="mb-7 grid gap-3 md:grid-cols-2">{todo.map((t) => <li key={t.h} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-or/40 bg-white px-6 py-5"><div><p className="font-medium">{t.t}</p><p className="text-[.9375rem] text-pierre">{t.x}</p></div><Link href={t.h} className="abtn abtn-p">{t.l}</Link></li>)}</ul>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat big label="Chiffre d'affaires" value={formatPrice(c.revenue)} now={c.revenue} before={p.revenue} hint="Commandes confirmées et livrées" />
        <Stat label="Visiteurs" value={num(c.visitors)} now={c.visitors} before={p.visitors} hint={`${num(c.visits)} visite${c.visits > 1 ? "s" : ""}`} />
        <Stat label="Commandes" value={num(c.orders)} now={c.orders} before={p.orders} href={`/admin/commandes?${q}`} />
        <Stat label="Articles vendus" value={num(c.pieces)} now={c.pieces} before={p.pieces} hint="Dans les commandes confirmées et livrées" />
        <Stat label="Commandes à traiter" value={num(c.todo)} href={`/admin/commandes?vue=todo&${q}`} hint={c.todo ? "Ouvrir la liste" : "Rien en attente"} />
        <Stat label="Taux de conversion" value={c.conversion === null ? "—" : `${num(Math.round(c.conversion * 1000) / 10)} %`} now={c.conversion} before={p.conversion} hint="Visites suivies d'une commande" />
        <Stat live label="Présents en ce moment" value={num(d.live)} hint="Actifs depuis moins de 2 minutes" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Chiffre d'affaires" className="xl:col-span-2">{c.revenue ? <Revenue data={d.series} unit={r.unit} /> : none("Pas encore de vente confirmée", "La courbe apparaîtra dès qu'une commande sera confirmée sur cette période.", "receipt")}</Panel>
        <Panel title="Visiteurs et commandes">{c.visitors || c.orders ? <Traffic data={d.series} unit={r.unit} /> : none("Aucune visite enregistrée", "La mesure commence dès la première visite de la boutique.", "eye")}</Panel>
        <Panel title="Évolution des commandes">{c.orders ? <OrdersBars data={d.series} unit={r.unit} /> : none("Aucune commande", "Choisissez une période plus large, ou attendez la première commande.", "receipt")}</Panel>
        <Panel title="Produits les plus vendus">{d.top.length ? <Top data={d.top} /> : none("Classement vide", "Il se construit à partir des commandes confirmées.", "star")}</Panel>
        <Panel title="Ventes par catégorie, en FCFA">{d.categories.length ? <Donut money data={d.categories.map((k) => ({ name: k.name, value: k.value }))} /> : none("Rien à répartir", "Les catégories vendues apparaîtront après vos premières commandes confirmées.", "folder")}</Panel>
        <Panel title="Répartition des commandes">{c.orders ? <Donut href={`/admin/commandes?${q}&vue=`} data={groups} /> : none("Aucune commande", "Un clic sur le graphique ouvrira les commandes concernées.", "receipt")}</Panel>
        <Panel title="Conversion">{c.conversion !== null ? <div className="grid items-center gap-6 sm:grid-cols-[13rem_1fr]"><Gauge value={c.conversion} /><dl className="divide-y divide-trait">{([["Visites", c.visits], ["Ont vu un produit", d.funnel.view_product ?? 0], ["Ont ajouté au panier", d.funnel.add_to_cart ?? 0], ["Ont commencé à commander", d.funnel.begin_checkout ?? 0], ["Ont commandé", c.buying]] as [string, number][]).map(([l, n]) => <div key={l} className="flex justify-between py-2.5"><dt>{l}</dt><dd className="tabular-nums">{num(n)}</dd></div>)}</dl></div> : none("Pas assez de données", "Le taux se calcule dès qu'une visite est enregistrée.", "percent")}</Panel>
      </div>
      <p className="mt-6 flex items-center gap-2 text-sm text-pierre"><Icon name="check" className="size-4" />Les robots et le compteur simulé sont exclus de ces chiffres.</p>
    </>
  );
}
