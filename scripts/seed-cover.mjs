// Installe les deux vidéos de couverture d'origine, une seule fois. Ne remplace jamais un choix du propriétaire.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import sharp from "sharp";
import { storage } from "./storage.mjs";
const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL, st = storage();
if (!url || !st) { console.log("[glam] Base ou stockage absent : couverture vidéo ignorée."); process.exit(0); }
const sql = postgres(url, { max: 1, prepare: false, ssl: /@?(localhost|127\.0\.0\.1)/.test(url) ? false : "require" });
try {
  if (!(await sql`select 1 from settings where key = 'cover'`).length) {
    const side = async (f, width, height, duration, name, fy = 50) => {
      const read = (ext) => readFileSync(new URL(`../assets/couverture/${f}.${ext}`, import.meta.url));
      const video = randomUUID(), poster = randomUUID(), v = read("mp4"), vk = `video/${video}.mp4`, pk = `original/${poster}.webp`;
      const { data, info } = await sharp(read("webp")).webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
      await st.put(vk, v, "video/mp4"); await st.put(pk, data, "image/webp");
      await sql`insert into videos ${sql({ id: video, storage_key: vk, mime: "video/mp4", name, bytes: v.length, width, height, duration })}`;
      await sql`insert into media ${sql({ id: poster, storage_key: pk, width: info.width, height: info.height, bytes: data.length, mime: "image/webp", alt: name })}`;
      return { video, poster, fx: 50, fy, rotate: 0 };
    };
    const cover = { enabled: true, desktop: await side("ordinateur", 576, 720, 33.7, "Montres exquises"), mobile: await side("telephone", 656, 1216, 25.1, "Boutique Glam’Inside Prestige", 70) };
    await sql`insert into settings (key, value) values ('cover', ${sql.json(cover)}) on conflict (key) do nothing`;
    console.log("[glam] couverture vidéo installée dans", st.name);
  }
} catch (e) { console.log("[glam] couverture vidéo non installée :", String(e.message ?? e).slice(0, 160)); }
await sql.end();
