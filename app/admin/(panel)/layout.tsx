import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { Sidebar, Toasts, type Nav } from "@/components/admin/client";
import { logoutAction } from "../actions/auth";
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin(), [{ n }] = await sql`select count(*)::int n from orders where status = 'pending'`;
  // Ordre imposé par le cahier des charges : ne pas modifier.
  const nav: Nav[] = [
    { href: "/admin", label: "Vue d'ensemble", icon: "grid" },
    { href: "/admin/commandes", label: "Commandes", icon: "receipt", badge: n, children: [{ href: "/admin/commandes", label: "Toutes les commandes" }, { href: "/admin/commandes/paniers", label: "Paniers abandonnés" }] },
    { href: "/admin/produits", label: "Produits", icon: "box", children: [{ href: "/admin/produits", label: "Tous les produits" }, { href: "/admin/produits/couverture", label: "Couverture et vidéos" }] }, { href: "/admin/categories", label: "Catégories", icon: "folder" }, { href: "/admin/promotions", label: "Codes promotionnels", icon: "percent" }, { href: "/admin/etiquettes", label: "Étiquettes", icon: "tag" },
    { href: "/admin/livraison", label: "Livraison", icon: "truck" }, { href: "/admin/sections", label: "Sections", icon: "layout" },
    { href: "/admin/parametres", label: "Paramètres", icon: "gear", children: [{ href: "/admin/parametres/pixels", label: "Pixels" }, { href: "/admin/parametres/reseaux", label: "Réseaux sociaux" }, { href: "/admin/parametres/visiteurs", label: "Visiteurs présents" }, { href: "/admin/parametres/identite", label: "Identité de marque" }, { href: "/admin/parametres/securite", label: "Sécurité" }] },
  ];
  return <div className="min-h-dvh bg-[#f7f6f3]"><Sidebar nav={nav} user={{ name: admin.name }} logout={logoutAction} shopUrl="/" /><main className="px-4 py-8 sm:px-6 lg:pl-76 lg:pr-9 lg:py-11"><div className="mx-auto max-w-[82rem]">{children}</div></main><Toasts /></div>;
}
