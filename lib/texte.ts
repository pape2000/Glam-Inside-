export type Bloc = { kind: "p"; text: string } | { kind: "ul"; items: string[] };
/** Met en forme une description saisie d'un seul tenant : sauts oubliés, puces, longs pavés. Les mots ne changent pas. */
export function blocs(raw: string): Bloc[] {
  const t = raw.replace(/\r/g, "")
    .replace(/([.!?…»])(?=[«A-ZÀÂÉÈÊÎÔ][^\s.]{0,14}[\s’'])/g, "$1\n")
    .replace(/([a-zàâéèêîôç])(?=(?:Une?|Les?|La|Cette|Ce|Des)\s[a-zàâéèêîôç])/g, "$1\n");
  const out: Bloc[] = [];
  for (const l of t.split("\n").map((x) => x.trim()).filter(Boolean)) {
    const b = l.match(/^[•●▪·*–-]\s*(.+)$/), last = out.at(-1);
    if (b) { if (last?.kind === "ul") last.items.push(b[1]); else out.push({ kind: "ul", items: [b[1]] }); continue; }
    if (l.length <= 460) { out.push({ kind: "p", text: l }); continue; }
    let cur = "";
    for (const s of l.split(/(?<=[.!?…]»?)\s+(?=[«A-ZÀÂÉÈÊÎÔ])/)) { if (cur && cur.length + s.length > 340) { out.push({ kind: "p", text: cur }); cur = s; } else cur = cur ? `${cur} ${s}` : s; }
    if (cur) out.push({ kind: "p", text: cur });
  }
  return out;
}
export const longueur = (b: Bloc[]) => b.reduce((n, x) => n + (x.kind === "p" ? x.text.length : x.items.join("").length), 0);
