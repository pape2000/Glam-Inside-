import { after } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sweepMails } from "@/lib/notify";
import { Sidebar, Toasts, type Nav } from "@/components/admin/client";
import { MailRelay } from "@/components/admin/mail";
import { logoutAction } from "../actions/auth";
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin(), [{ n }] = await sql`select count(*)::int n from orders where status = 'pending'`;
  after(() => sweepMails());
  // Ordre imposé par le cahier des charges : ne pas modifier. Les sous-rubriques vivent dans leur page, jamais ici.
  const nav: Nav[] = [
    { href: "/admin", label: "Vue d'ensemble", icon: "grid" },
    { href: "/admin/commandes", label: "Commandes", icon: "receipt", badge: n },
    { href: "/admin/produits", label: "Produits", icon: "box" }, { href: "/admin/variantes", label: "Variantes", icon: "layers" }, { href: "/admin/categories", label: "Catégories", icon: "folder" }, { href: "/admin/promotions", label: "Codes promotionnels", icon: "percent" }, { href: "/admin/etiquettes", label: "Étiquettes", icon: "tag" },
    { href: "/admin/livraison", label: "Livraison", icon: "truck" }, { href: "/admin/sections", label: "Sections", icon: "layout" },
    { href: "/admin/parametres", label: "Paramètres", icon: "gear" },
  ];
  return <div className="min-h-dvh bg-[#f7f6f3]"><Sidebar nav={nav} user={{ name: admin.name }} logout={logoutAction} shopUrl="/" /><main className="px-4 py-8 sm:px-6 lg:pl-76 lg:pr-9 lg:py-11"><div className="mx-auto max-w-[82rem]">{children}</div></main><Toasts /><MailRelay /></div>;
}
