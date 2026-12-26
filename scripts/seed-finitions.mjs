// Finitions demandées par le propriétaire, posées une seule fois : logo doré sur le socle des photos Or & ambre, logo et icône officiels dans Identité de marque, quelques étiquettes.
// Rien n'est remplacé si le propriétaire a déjà choisi autre chose. La page publiée est reprise telle quelle, avec les seules photos changées.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import sharp from "sharp";
import { storage } from "./storage.mjs";
const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL, st = storage();
if (!url || !st) { console.log("[glam] Base ou stockage absent : finitions ignorées."); process.exit(0); }
const VITRINE = ["divine", "most", "encelade", "guerlain", "kirke", "eros", "forever", "megamare", "supreme"], AVANT = "0a0b0000-a3b7-4e00-8000-", APRES = "0a0b0001-a3b7-4e00-8000-", LOGO = "0a0b0002-a3b7-4e00-8000-00000000000";
// « Exclusivité » : les trois montres dont le cadran porte la signature Glam’Inside. « Coup de cœur » et « Sélection » : choix éditoriaux. « Nouveau » n'est pas posé : aucune date d'arrivée ne le justifie.
const POSE = { exclusivite: ["safari", "matamba", "bantu"], "coup-de-coeur": ["dubai-flowers", "acqua-di-parma", "bois-imperial", "celestia"], selection: ["jean-paul-gaultier-divine", "marc-antoine-barrois-encelade", "dior-sauvage-100ml", "galaxie"] };
const NOMS = { exclusivite: ["Exclusivité", "noir"], "coup-de-coeur": ["Coup de cœur", "ivoire"], selection: ["Sélection", "champagne"] };
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {}, ssl: /@?(localhost|127\.0\.0\.1)/.test(url) ? false : "require", types: { bigint: { to: 20, from: [20], serialize: String, parse: Number } } });
const ranger = async (id, file, alt) => { const data = readFileSync(new URL(file, import.meta.url)), m = await sharp(data).metadata(), key = `original/${id}.${m.format}`; await st.put(key, data, `image/${m.format}`); await sql`insert into media ${sql({ id, storage_key: key, width: m.width, height: m.height, bytes: data.length, mime: `image/${m.format}`, alt })} on conflict (id) do nothing`; return id; };
try {
  if (!(await sql`select 1 from settings where key = 'finitions_logo'`).length) {
    for (const [n, f] of VITRINE.entries()) await ranger(`${APRES}0000000000${String(n + 1).padStart(2, "0")}`, `../assets/vitrine/${f}.webp`, "Collection Or & ambre, logo Glam’Inside sur le socle");
    const [logo, mark, favicon] = [await ranger(`${LOGO}1`, "../public/brand/logo.png", "Logo Glam’Inside"), await ranger(`${LOGO}2`, "../public/brand/mark.png", "Monogramme Glam’Inside"), await ranger(`${LOGO}3`, "../public/brand/icon.png", "Icône Glam’Inside")];
    const n = await sql.begin(async (tx) => {
      await tx`update sections set content = replace(content::text, ${AVANT}, ${APRES})::jsonb, updated_at = now() where content::text like ${`%${AVANT}%`}`;
      await tx`insert into section_publications (snapshot, author) select replace(snapshot::text, ${AVANT}, ${APRES})::jsonb, 'Finitions' from (select snapshot from section_publications order by id desc limit 1) p where snapshot::text like ${`%${AVANT}%`}`;
      const [b] = await tx`select value from settings where key = 'brand'`, [c] = await tx`select value from settings where key = 'contact'`, v = b?.value ?? {}, tel = c?.value?.phone;
      // Le bandeau ne dit que des faits déjà en place : le seul paiement actif est à la livraison, et ce numéro est celui des réglages.
      const next = { logo: v.logo ?? logo, mark: v.mark ?? mark, favicon: v.favicon ?? favicon, announcement: v.announcement || (tel ? `Paiement à la livraison · ${c.value.whatsapp ? "WhatsApp" : "Tél."} ${tel.replace(/^\+221\s*/, "")}` : "") };
      await tx`insert into settings (key, value) values ('brand', ${tx.json(next)}) on conflict (key) do update set value = settings.value || excluded.value, updated_at = now()`;
      let k = 0;
      if (!(await tx`select 1 from product_tags limit 1`).length) for (const [slug, produits] of Object.entries(POSE)) {
        const [t] = await tx`insert into tags (name, slug, tone, position) values (${NOMS[slug][0]}, ${slug}, ${NOMS[slug][1]}, (select coalesce(max(position), 0) + 1 from tags)) on conflict (slug) do update set slug = excluded.slug returning id`;
        k += (await tx`insert into product_tags (product_id, tag_id) select id, ${t.id} from products where slug = any(${produits}) and status = 'published' on conflict do nothing returning product_id`).length;
      }
      await tx`insert into settings (key, value) values ('finitions_logo', ${tx.json({ etiquettes: k })})`; return k;
    });
    console.log("[glam] finitions : neuf photos au logo, identité complète,", n, "étiquettes posées");
  }
} catch (e) { console.log("[glam] finitions non installées :", String(e.message ?? e).slice(0, 200)); }
await sql.end();
