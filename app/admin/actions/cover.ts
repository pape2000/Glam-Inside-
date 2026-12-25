"use server";
import { act, type Result } from "@/lib/action";
import { logActivity } from "@/lib/auth";
import { ShopError } from "@/lib/cart";
import { cleanCover, filled, type Cover } from "@/lib/cover";
import { sql } from "@/lib/db";
import { drop, get, put, removeMediaIfUnused } from "@/lib/media";

const UUID = /^[0-9a-f-]{36}$/, MAX = 45 * 1024 * 1024;
const save = (key: string, v: Cover) => sql`insert into settings (key, value) values (${key}, ${sql.json(v as never)}) on conflict (key) do update set value = excluded.value, updated_at = now()`;
/** Assemble les tranches reçues, vérifie que le fichier est bien une vidéo, puis l'enregistre. */
export const finishVideo = async (id: string, parts: number, info: { name: string; width: number; height: number; duration: number }): Promise<Result> => act(async (a) => {
  if (!UUID.test(id) || !Number.isInteger(parts) || parts < 1 || parts > 16) throw new ShopError("Envoi invalide.");
  const keys = Array.from({ length: parts }, (_, n) => `envoi/${id}/${n}`), bufs: Buffer[] = [];
  try {
    for (const k of keys) { const b = await get(k); if (!b) throw new ShopError("L'envoi est incomplet. Recommencez."); bufs.push(b); }
    const data = Buffer.concat(bufs); if (data.length > MAX) throw new ShopError("Vidéo trop lourde (45 Mo au maximum).");
    const mime = data.subarray(4, 8).toString("latin1") === "ftyp" ? "video/mp4" : data.readUInt32BE(0) === 0x1a45dfa3 ? "video/webm" : null;
    if (!mime) throw new ShopError("Ce fichier n'est pas une vidéo MP4 ou WebM.");
    const num = (v: number, m: number) => (Number.isFinite(v) ? Math.min(m, Math.max(0, v)) : 0), storage_key = `video/${id}.${mime === "video/mp4" ? "mp4" : "webm"}`;
    await put(storage_key, data, mime);
    await sql`insert into videos ${sql({ id, storage_key, mime, bytes: data.length, name: String(info.name ?? "").slice(0, 160), width: Math.round(num(info.width, 9999)), height: Math.round(num(info.height, 9999)), duration: num(info.duration, 9999) })}`;
    await logActivity(a, "envoi", "vidéo", id, info.name); return { ok: "Vidéo reçue. Vérifiez le cadrage, puis publiez.", id };
  } finally { await Promise.all(keys.map(drop)); }
});
export const saveCoverDraft = async (raw: Cover): Promise<Result> => act(async () => { await save("cover_draft", cleanCover(raw)); return {}; });
export const publishCover = async (raw: Cover): Promise<Result> => act(async (a) => {
  const next = cleanCover(raw);
  if (next.enabled && !filled(next.desktop) && !filled(next.mobile)) throw new ShopError("Ajoutez au moins une vidéo ou une image avant d'activer la couverture.");
  const ids = [next.desktop.video, next.mobile.video].filter((v) => !!v) as string[];
  if (ids.length && (await sql`select id from videos where id = any(${ids}::uuid[])`).length !== new Set(ids).size) throw new ShopError("Une vidéo n'existe plus. Rechargez la page.");
  const rows = await sql`select key, value from settings where key in ('cover', 'cover_previous')`, at = (k: string) => rows.find((r) => r.key === k)?.value as Cover | undefined, old = at("cover");
  await sql.begin(async (tx) => {
    const w = (k: string, v: Cover) => tx`insert into settings (key, value) values (${k}, ${tx.json(v as never)}) on conflict (key) do update set value = excluded.value, updated_at = now()`;
    if (old && JSON.stringify(cleanCover(old)) !== JSON.stringify(next)) await w("cover_previous", cleanCover(old)); await w("cover", next); await tx`delete from settings where key = 'cover_draft'`;
  });
  await logActivity(a, "publication", "couverture vidéo", "", next.enabled ? "activée" : "désactivée");
  await tidy(at("cover_previous")); return next.enabled ? "Couverture publiée sur la boutique." : "Couverture vidéo désactivée. La bannière aux produits est affichée.";
});
export const discardCoverDraft = async (): Promise<Result> => act(async () => { await sql`delete from settings where key = 'cover_draft'`; return "Brouillon abandonné. La version en ligne n'a pas changé."; });
export const reopenPrevious = async (): Promise<Result> => act(async () => { const [p] = await sql`select value from settings where key = 'cover_previous'`; if (!p) throw new ShopError("Aucune version précédente."); await save("cover_draft", cleanCover(p.value)); return "Version précédente reprise dans le brouillon. Publiez pour l'appliquer."; });
/** Libère le stockage : seules la version en ligne, la précédente et le brouillon sont conservés. */
async function tidy(gone?: Cover) {
  const lost = await sql`delete from videos v where created_at < now() - interval '10 minutes' and not exists (select 1 from settings where key in ('cover', 'cover_previous', 'cover_draft') and value::text like '%' || v.id || '%') returning storage_key`;
  for (const v of lost) await drop(v.storage_key);
  for (const p of [gone?.desktop?.poster, gone?.mobile?.poster]) if (p) await removeMediaIfUnused(p);
}
