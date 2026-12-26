"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatPrice } from "@/lib/pricing";
import type { Point } from "@/lib/stats";

const C = { noir: "#0a0a0a", or: "#b8954a", nuit: "#5a554c", trait: "#e6e2da", pierre: "#6b645a" };
const PAL = ["#b8954a", "#33506f", "#5d1f2b", "#4d7f68", "#8a7aa0", "#c98f6b", "#7a7468", "#1c2430"];
const n = (v: number) => new Intl.NumberFormat("fr-FR").format(v);
const kilo = (v: number) => (v >= 1e6 ? `${n(Math.round(v / 1e5) / 10)} M` : v >= 1000 ? `${n(Math.round(v / 100) / 10)} k` : String(v));
const label = (t: string, unit: string, long = false) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...(unit === "hour" ? { hour: "2-digit" as const, minute: "2-digit" as const } : unit === "month" ? { month: long ? "long" as const : "short" as const, year: long ? "numeric" as const : undefined } : { day: "numeric" as const, month: long ? "long" as const : "short" as const, weekday: long ? "long" as const : undefined }) }).format(new Date(t));
const axis = { tick: { fill: C.pierre, fontSize: 12 }, tickLine: false, axisLine: false } as const;
/* eslint-disable @typescript-eslint/no-explicit-any */
function Tip({ active, payload, title, money }: any) {
  if (!active || !payload?.length) return null;
  return <div className="rounded-lg bg-noir px-4 py-3 text-sm text-ivoire shadow-xl"><p className="mb-1 text-ivoire/75">{title?.(payload[0].payload) ?? payload[0].payload.name}</p>{payload.map((p: any) => <p key={p.dataKey} className="tabular-nums">{p.name} : <strong className="font-medium">{money?.includes(p.dataKey) ? formatPrice(p.value) : n(p.value)}</strong></p>)}</div>;
}
const Box = ({ children, h = 280 }: { children: React.ReactElement; h?: number }) => <div style={{ height: h }} className="w-full"><ResponsiveContainer width="100%" height="100%" minWidth={0}>{children}</ResponsiveContainer></div>;
export function Revenue({ data, unit }: { data: Point[]; unit: string }) {
  return <Box><AreaChart data={data} margin={{ left: 4, right: 12, top: 8 }} accessibilityLayer><defs><linearGradient id="r" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={C.or} stopOpacity=".32" /><stop offset="1" stopColor={C.or} stopOpacity="0" /></linearGradient></defs><CartesianGrid stroke={C.trait} vertical={false} /><XAxis dataKey="t" {...axis} tickFormatter={(t) => label(t, unit)} minTickGap={34} /><YAxis {...axis} width={52} tickFormatter={kilo} /><Tooltip content={<Tip money={["revenue"]} title={(p: Point) => label(p.t, unit, true)} />} cursor={{ stroke: C.or }} /><Area name="Chiffre d'affaires" dataKey="revenue" type="monotone" stroke={C.or} strokeWidth={2.2} fill="url(#r)" isAnimationActive={false} activeDot={{ r: 5 }} /></AreaChart></Box>;
}
export function Donut({ data, money, href }: { data: { name: string; value: number; key?: string }[]; money?: boolean; href?: string }) {
  const router = useRouter(), total = data.reduce((s, d) => s + d.value, 0), [hi, setHi] = useState<number | null>(null), cur = hi === null ? null : data[hi];
  return (
    <div className="grid items-center gap-6 sm:grid-cols-[13rem_1fr]">
      <div className="relative mx-auto size-52"><ResponsiveContainer width="100%" height="100%" minWidth={0}><PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius="70%" outerRadius="100%" paddingAngle={data.length > 1 ? 2 : 0} stroke="none" isAnimationActive={false} onMouseEnter={(_, i) => setHi(i)} onMouseLeave={() => setHi(null)}>{data.map((_, i) => <Cell key={i} fill={PAL[i % PAL.length]} opacity={hi === null || hi === i ? 1 : 0.35} />)}</Pie></PieChart></ResponsiveContainer>
        <p className="pointer-events-none absolute inset-0 grid place-content-center px-8 text-center"><span className="font-display text-2xl leading-tight tabular-nums">{money ? kilo(cur?.value ?? total) : n(cur?.value ?? total)}</span><span className="text-[.8125rem] leading-tight text-pierre">{cur?.name ?? (money ? "FCFA au total" : "commandes")}</span></p></div>
      <ul className="space-y-0.5">{data.map((d, i) => { const inner = <><span className="size-3 flex-none rounded-sm" style={{ background: PAL[i % PAL.length] }} /><span className="flex-1 text-left leading-tight">{d.name}</span><span className="whitespace-nowrap tabular-nums" title={money ? formatPrice(d.value) : undefined}>{n(d.value)}</span><span className="w-11 flex-none whitespace-nowrap text-right text-sm tabular-nums text-pierre">{Math.round((d.value / total) * 100)} %</span></>; return <li key={d.name} onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)}>{href && d.key ? <button className="flex min-h-10 w-full items-center gap-3 rounded-md px-2 hover:bg-ivoire" onClick={() => router.push(href + d.key)}>{inner}</button> : <div className="flex min-h-10 items-center gap-3 px-2">{inner}</div>}</li>; })}</ul>
    </div>
  );
}
export function OrdersBars({ data, unit }: { data: Point[]; unit: string }) {
  const [by, setBy] = useState(unit === "month" ? "mois" : "jour");
  const rows = useMemo(() => {
    if (unit !== "day" || by === "jour") return data.map((d) => ({ t: d.t, orders: d.orders }));
    const m = new Map<string, number>();
    for (const d of data) { const x = new Date(d.t); if (by === "semaine") x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); else x.setUTCDate(1); const k = x.toISOString(); m.set(k, (m.get(k) ?? 0) + d.orders); }
    return [...m].map(([t, orders]) => ({ t, orders }));
  }, [data, by, unit]);
  const u = by === "mois" ? "month" : unit, title = (p: { t: string }) => (by === "semaine" ? `Semaine du ${label(p.t, "day", true)}` : label(p.t, u, true));
  return <>{unit === "day" && <div role="group" aria-label="Regrouper" className="mb-4 flex gap-1">{["jour", "semaine", "mois"].map((x) => <button key={x} aria-pressed={by === x} onClick={() => setBy(x)} className="min-h-9 rounded-md px-3 text-sm text-pierre hover:bg-ivoire aria-pressed:bg-ivoire aria-pressed:font-medium aria-pressed:text-noir">Par {x}</button>)}</div>}<Box h={250}><BarChart data={rows} margin={{ left: -8, right: 8, top: 8 }} accessibilityLayer><CartesianGrid stroke={C.trait} vertical={false} /><XAxis dataKey="t" {...axis} tickFormatter={(t) => label(t, u)} minTickGap={28} /><YAxis {...axis} width={44} allowDecimals={false} /><Tooltip content={<Tip title={title} />} cursor={{ fill: "#f6f1e7" }} /><Bar name="Commandes" dataKey="orders" fill={C.nuit} radius={[4, 4, 0, 0]} maxBarSize={38} isAnimationActive={false} /></BarChart></Box></>;
}
export function Top({ data }: { data: { id: number | null; name: string; qty: number; value: number }[] }) {
  const router = useRouter(), max = Math.max(...data.map((d) => d.qty));
  return <ol className="space-y-1.5">{data.map((d) => <li key={`${d.id}${d.name}`}><button disabled={!d.id} onClick={() => router.push(`/admin/produits/${d.id}`)} className="w-full rounded-md px-2 py-1.5 text-left enabled:hover:bg-ivoire" title={`${d.name} : ${d.qty} vendus, ${formatPrice(d.value)}`}><span className="flex justify-between gap-4 text-[.9375rem]"><span className="truncate">{d.name}</span><span className="flex-none tabular-nums">{n(d.qty)} <span className="text-sm text-pierre">· {formatPrice(d.value)}</span></span></span><span className="mt-1.5 block h-2 rounded-full bg-ivoire"><span className="block h-2 rounded-full bg-or" style={{ width: `${(d.qty / max) * 100}%` }} /></span></button></li>)}</ol>;
}
export function Traffic({ data, unit }: { data: Point[]; unit: string }) {
  // Deux tracés alignés et synchronisés plutôt qu'un double axe, qui fausserait la comparaison.
  const G = ({ k, name, color }: { k: "visitors" | "orders"; name: string; color: string }) => <div><p className="mb-1 flex items-center gap-2 text-sm"><span className="size-3 rounded-sm" style={{ background: color }} />{name}</p><Box h={132}><AreaChart data={data} syncId="trafic" margin={{ left: -8, right: 8, top: 6 }} accessibilityLayer><CartesianGrid stroke={C.trait} vertical={false} /><XAxis dataKey="t" {...axis} tickFormatter={(t) => label(t, unit)} minTickGap={34} /><YAxis {...axis} width={44} allowDecimals={false} tickCount={3} /><Tooltip content={<Tip title={(p: Point) => label(p.t, unit, true)} />} cursor={{ stroke: color }} /><Area name={name} dataKey={k} type="monotone" stroke={color} fill={color} fillOpacity={0.12} strokeWidth={2} isAnimationActive={false} /></AreaChart></Box></div>;
  return <div className="space-y-5"><G k="visitors" name="Visiteurs" color={C.or} /><G k="orders" name="Commandes" color={C.nuit} /></div>;
}
/** Parcours : chaque barre se lit par rapport au nombre de visites, sans échelle à deviner. */
export function Funnel({ steps, rate }: { steps: [string, number][]; rate: number }) {
  const max = Math.max(1, steps[0][1]);
  return <><ol className="space-y-3.5">{steps.map(([l, v], i) => { const p = Math.min(1, v / max), last = i === steps.length - 1; return <li key={l}><p className="flex justify-between gap-4 text-[.9375rem]"><span className={last ? "font-medium" : ""}>{l}</span><span className="tabular-nums">{n(v)}{i > 0 && <span className="ml-2 inline-block w-12 text-right text-sm text-pierre">{Math.round(p * 100)} %</span>}</span></p><span className="mt-1.5 block h-3 rounded-sm bg-ivoire"><span className={`block h-3 rounded-sm ${last ? "bg-or" : "bg-[#5a554c]"}`} style={{ width: `${v ? Math.max(1.5, p * 100) : 0}%`, opacity: last ? 1 : 1 - i * 0.17 }} /></span></li>; })}</ol><p className="mt-5 border-t border-trait pt-4 text-pierre"><strong className="font-display text-2xl font-normal text-noir">{n(Math.round(rate * 1000) / 10)} %</strong> des visites se terminent par une commande.</p></>;
}
