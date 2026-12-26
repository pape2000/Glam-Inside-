import "server-only";
import { revalidatePath, updateTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { requireAdmin, type Admin } from "./auth";
import { ShopError } from "./cart";

export type Result = { ok?: string; error?: string; id?: string | number; relais?: boolean };
/** Enveloppe commune : session exigée, erreurs lisibles, boutique rafraîchie immédiatement. */
export async function act(fn: (a: Admin) => Promise<string | Result>): Promise<Result> {
  const admin = await requireAdmin();
  try {
    const r = await fn(admin);
    updateTag("catalog"); updateTag("site"); revalidatePath("/admin", "layout");
    return typeof r === "string" ? { ok: r } : r;
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ShopError) return { error: e.message };
    const code = (e as { code?: string }).code;
    if (code === "23505") return { error: "Cette valeur existe déjà. Choisissez-en une autre." };
    if (code === "23514" || code === "22P02" || code === "22003") return { error: "Une valeur saisie n'est pas acceptée. Vérifiez les champs." };
    if (code === "23503") return { error: "Un élément lié n'existe plus. Rechargez la page." };
    console.error("[gestionnaire]", e);
    return { error: e instanceof Error && !code ? e.message : "L'enregistrement a échoué. Réessayez." };
  }
}
export const str = (f: FormData, k: string, n = 200) => String(f.get(k) ?? "").trim().slice(0, n);
export const bool = (f: FormData, k: string) => f.get(k) === "on" || f.get(k) === "1" || f.get(k) === "true";
export function int(f: FormData, k: string, label: string, o: { required?: boolean; min?: number; max?: number } = {}): number | null {
  const s = str(f, k).replace(/[\s\u202f\u00a0]/g, "");
  if (!s) { if (o.required) throw new ShopError(`${label} : ce champ est obligatoire.`); return null; }
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n < (o.min ?? 0) || n > (o.max ?? 1e9)) throw new ShopError(`${label} : saisissez un nombre entier${o.min ? ` à partir de ${o.min}` : ""}${o.max ? ` et jusqu'à ${o.max}` : ""}.`);
  return n;
}
export const idList = (v: unknown, n = 500) => (Array.isArray(v) ? [...new Set(v.map(Number).filter((x) => Number.isSafeInteger(x) && x > 0))].slice(0, n) : []);
export const json = <T,>(f: FormData, k: string, d: T): T => { try { return JSON.parse(String(f.get(k) ?? "")) as T; } catch { return d; } };
