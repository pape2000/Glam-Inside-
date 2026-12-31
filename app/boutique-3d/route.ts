import { redirect } from "next/navigation";
/** Adresse courte de la boutique 3D ; les fichiers sont servis depuis public/boutique-3d. */
export function GET() { redirect("/boutique-3d/index.html"); }
