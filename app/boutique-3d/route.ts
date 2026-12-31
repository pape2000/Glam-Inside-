import { pageBoutique3D, pageFermee } from "@/lib/boutique-3d-page";
import { getSettings } from "@/lib/settings";
export const dynamic = "force-dynamic";
/** La boutique 3D, à part du site : aucune page du site n'en charge quoi que ce soit. L'interrupteur du gestionnaire est vérifié ici, à chaque entrée. */
export async function GET() {
  const { boutique3d } = await getSettings(), h = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" };
  return boutique3d.actif ? new Response(pageBoutique3D(boutique3d), { headers: h }) : new Response(pageFermee, { status: 404, headers: h });
}
