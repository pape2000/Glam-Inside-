// Vidéos de couverture : versions allégées (WebM VP9 et MP4 H.264), servies telles quelles par le réseau de Vercel.
// Les deux vidéos d'origine sont déjà prêtes dans public/couverture. Une vidéo envoyée par le propriétaire est convertie ici, au déploiement suivant,
// et gardée dans le stockage pour ne l'être qu'une fois. En attendant, elle est lue par /video/[id].
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import postgres from "postgres";
import { storage } from "./storage.mjs";
const root = new URL("..", import.meta.url).pathname, dir = path.join(root, "public/couverture"), out = {}, url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL, st = storage();
const READY = { 4140633: "ordinateur", 2917889: "telephone" }; // reconnues à leur poids exact
const save = () => writeFileSync(path.join(root, "lib/flux.json"), `${JSON.stringify(out)}\n`);
if (!url || !st) { save(); process.exit(0); }
const sql = postgres(url, { max: 1, prepare: false, ssl: /@?(localhost|127\.0\.0\.1)/.test(url) ? false : "require" });
const ffmpeg = async () => { const p = await import("ffmpeg-static").then((m) => m.default, () => null); return p && existsSync(p) ? p : "ffmpeg"; };
try {
  const [c] = await sql`select value from settings where key = 'cover'`, ids = [c?.value.desktop?.video, c?.value.mobile?.video].filter(Boolean), rows = ids.length ? await sql`select id, storage_key, bytes::int bytes, height > width as tall from videos where id = any(${ids}::uuid[])` : [];
  for (const v of rows) try {
    const base = READY[v.bytes];
    if (base) { const f = (e) => `/couverture/${readdirSync(dir).find((x) => x.startsWith(base) && x.endsWith(e))}`; out[v.id] = { webm: f(".webm"), mp4: f(".mp4") }; continue; }
    mkdirSync(dir, { recursive: true }); const r = {};
    for (const e of ["mp4", "webm"]) {
      const key = `flux/${v.id}.${e}`; let data = await st.get(key).catch(() => null);
      if (!data) {
        const t = mkdtempSync(path.join(tmpdir(), "flux-")), a = path.join(t, "a"), b = path.join(t, `b.${e}`), src = await st.get(v.storage_key); if (!src) throw new Error("original absent"); writeFileSync(a, src);
        const size = v.tall ? "scale='min(608,iw)':-2" : "scale='min(1280,iw)':-2";
        execFileSync(await ffmpeg(), ["-v", "error", "-y", "-i", a, "-an", "-vf", `${size},fps=30,format=yuv420p`, ...(e === "mp4" ? ["-c:v", "libx264", "-preset", "slow", "-crf", "29", "-maxrate", "1400k", "-bufsize", "2800k", "-g", "60", "-movflags", "+faststart"] : ["-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "44", "-g", "90", "-row-mt", "1", "-deadline", "good", "-cpu-used", "3"]), b], { timeout: 240000, stdio: ["ignore", "ignore", "inherit"] });
        data = readFileSync(b); await st.put(key, data, `video/${e}`);
      }
      writeFileSync(path.join(dir, `${v.id}.${e}`), data); r[e] = `/couverture/${v.id}.${e}`;
    }
    out[v.id] = r;
  } catch (e) { console.log("[glam] vidéo laissée telle quelle :", String(e.message ?? e).slice(0, 160)); }
  console.log("[glam] couverture allégée :", Object.keys(out).length, "vidéo(s)");
} catch (e) { console.log("[glam] couverture allégée ignorée :", String(e.message ?? e).slice(0, 160)); }
save(); await sql.end();
