// Photographie de la boutique fournie par le propriétaire, posée une seule fois dans la section « La maison » (à propos), à la place du parfum.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import sharp from "sharp";
import { storage } from "./storage.mjs";
const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL, st = storage(), ID = "0a0b0003-a3b7-4e00-8000-000000000001";
if (!url || !st) { console.log("[glam] Base ou stockage absent : photo de la maison ignorée."); process.exit(0); }
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {}, ssl: /@?(localhost|127\.0\.0\.1)/.test(url) ? false : "require" });
try {
  if (!(await sql`select 1 from settings where key = 'photo_maison'`).length) {
    const data = readFileSync(new URL("../assets/maison.webp", import.meta.url)), m = await sharp(data).metadata(), key = `original/${ID}.webp`;
    await st.put(key, data, "image/webp"); await sql`insert into media ${sql({ id: ID, storage_key: key, width: m.width, height: m.height, bytes: data.length, mime: "image/webp", alt: "La boutique Glam’Inside" })} on conflict (id) do nothing`;
    await sql.begin(async (tx) => {
      const neuf = tx.json({ image: ID, products: [] });
      await tx`update sections set content = content || ${neuf}, updated_at = now() where type = 'brand' and content->>'image' is null`;
      // La version publiée est reprise telle quelle : aucun brouillon n'est publié au passage.
      await tx`insert into section_publications (snapshot, author) select jsonb_agg(case when e->>'type' = 'brand' and e->'content'->>'image' is null then jsonb_set(e, '{content}', (e->'content') || ${neuf}) else e end order by o), 'Photo de la maison'
        from (select snapshot from section_publications order by id desc limit 1) p, jsonb_array_elements(p.snapshot) with ordinality x(e, o) having bool_or(e->>'type' = 'brand' and e->'content'->>'image' is null)`;
      await tx`insert into settings (key, value) values ('photo_maison', ${tx.json({ media: ID })})`;
    });
    console.log("[glam] photo de la maison installée");
  }
} catch (e) { console.log("[glam] photo de la maison non installée :", String(e.message ?? e).slice(0, 200)); }
await sql.end();
