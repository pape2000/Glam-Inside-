// Installe la collection « Or & ambre » dans la vitrine de l'accueil, une seule fois. Les photographies sont celles des produits, détourées et posées dans un même décor.
// L'ancienne version de la page reste dans « Versions publiées ». Un choix ultérieur du propriétaire n'est jamais remplacé.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import sharp from "sharp";
import { storage } from "./storage.mjs";
const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL, st = storage();
if (!url || !st) { console.log("[glam] Base ou stockage absent : vitrine ignorée."); process.exit(0); }
// Ordre pensé pour l'œil : l'or, le noir et l'ambre alternent, le rouge arrive au milieu.
const PIECES = [["jean-paul-gaultier-divine", "divine"], ["azzaro-the-most-wanted", "most"], ["marc-antoine-barrois-encelade", "encelade"], ["guerlain-l-homme-ideal", "guerlain"], ["kirke-tiziana-terenzi", "kirke"], ["versace-eros-flame", "eros"], ["azzaro-forever-wanted", "forever"], ["megamare-orto-parisi", "megamare"], ["yves-saint-laurent-supreme-bouquet", "supreme"]];
const id = (n) => `0a0b0000-a3b7-4e00-8000-0000000000${String(n + 1).padStart(2, "0")}`;
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {}, ssl: /@?(localhost|127\.0\.0\.1)/.test(url) ? false : "require", types: { bigint: { to: 20, from: [20], serialize: String, parse: Number } } });
try {
  if (!(await sql`select 1 from settings where key = 'vitrine_or_ambre'`).length) {
    const prods = await sql`select id, slug, name from products where slug = any(${PIECES.map((p) => p[0])}) and status in ('published','sold_out')`, pieces = [];
    for (const [n, [slug, file]] of PIECES.entries()) {
      const p = prods.find((x) => x.slug === slug); if (!p) continue;
      const data = readFileSync(new URL(`../assets/vitrine/${file}.webp`, import.meta.url)), m = await sharp(data).metadata(), key = `original/${id(n)}.webp`;
      await st.put(key, data, "image/webp");
      await sql`insert into media ${sql({ id: id(n), storage_key: key, width: m.width, height: m.height, bytes: data.length, mime: "image/webp", alt: `${p.name}, collection Or & ambre` })} on conflict (id) do nothing`;
      pieces.push({ product: [p.id], image: id(n), zoom: 100, fx: 50, fy: 50 });
    }
    if (pieces.length >= 6) await sql.begin(async (tx) => {
      const c = tx.json({ title: "Or & ambre", text: "Des flacons choisis pour leur lumière.", layout: "defile", pieces, button: "Tous les parfums", link: "/collections/parfums", theme: "noir" });
      const [s] = await tx`select id from sections where type = 'promotions' and enabled order by position, id limit 1`; if (!s) return;
      await tx`update sections set name = 'Vitrine Or & ambre', content = content || ${c}, updated_at = now() where id = ${s.id}`;
      // La page publiée est reprise telle quelle, seule cette section change : aucun brouillon n'est publié au passage.
      await tx`insert into section_publications (snapshot, author) select jsonb_agg(case when e->>'id' = ${s.id} then jsonb_set(jsonb_set(e, '{name}', '"Vitrine Or & ambre"'), '{content}', (e->'content') || ${c}) else e end order by o), 'Direction artistique' from (select snapshot from section_publications order by id desc limit 1) p, jsonb_array_elements(p.snapshot) with ordinality x(e, o) having count(*) > 0`;
      await tx`insert into settings (key, value) values ('vitrine_or_ambre', ${tx.json({ pieces: pieces.length })})`;
      console.log("[glam] vitrine Or & ambre :", pieces.length, "pièces");
    });
  }
} catch (e) { console.log("[glam] vitrine non installée :", String(e.message ?? e).slice(0, 200)); }
await sql.end();
