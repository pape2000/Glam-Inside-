import Link from "next/link";
import type { Category } from "@/lib/shop";
import type { SiteSettings } from "@/lib/settings";
import { SocialIcon } from "@/components/ui";
import { Live } from "./analytics";

const H = ({ children }: { children: React.ReactNode }) => <h2 className="nom text-or-clair">{children}</h2>;
const A = ({ href, children }: { href: string; children: React.ReactNode }) => <li><Link href={href} className="inline-block py-1.5 text-ivoire/85 hover:text-or-clair">{children}</Link></li>;
export function Footer({ s, cats }: { s: SiteSettings; cats: Category[] }) {
  const { brand, contact } = s;
  return (
    <footer className="no-print sombre bg-noir text-ivoire">
      <div className="wrap grid gap-14 py-14 lg:grid-cols-[1.15fr_2fr] lg:gap-24 lg:py-20">
        <div>
          <img src={brand.logo ? `/media/${brand.logo}/320` : "/brand/logo.png"} alt={brand.name} width={279} height={311} loading="lazy" className="h-[5.5rem] w-auto object-contain object-left" />
          {brand.about && <p className="mt-6 max-w-sm text-ivoire/85">{brand.about}</p>}
          {s.socials.length > 0 && <ul className="mt-8 flex flex-wrap gap-3">{s.socials.map((x) => <li key={x.id}><a href={x.url} target="_blank" rel="noopener noreferrer" aria-label={x.name} title={x.name} className="grid size-11 place-items-center rounded-full bg-white text-noir transition-transform duration-300 hover:-translate-y-0.5"><SocialIcon name={x.icon} className="size-5" /></a></li>)}</ul>}
          {s.visitors.publicDisplay && <div className="mt-8 text-ivoire/85"><Live /></div>}
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-3">
          <nav aria-label="Collections"><H>Collections</H><ul className="mt-4">{cats.map((c) => <A key={c.id} href={`/collections/${c.slug}`}>{c.name}</A>)}<A href="/promotions">Sélection précieuse</A></ul></nav>
          <nav aria-label="Informations"><H>Votre commande</H><ul className="mt-4">{Object.entries(s.pages).map(([k, p]) => <A key={k} href={`/infos/${k}`}>{p.title}</A>)}<A href="/panier">Votre panier</A></ul></nav>
          <div className="col-span-2 md:col-span-1"><H>Nous joindre</H>
            <address className="mt-4 not-italic">
              {contact.phone && <a className="block py-1.5 text-ivoire/85 hover:text-or-clair" href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}>{contact.phone}</a>}
              {contact.whatsapp && <a className="block py-1.5 text-ivoire/85 hover:text-or-clair" href={`https://wa.me/${contact.whatsapp}`} target="_blank" rel="noopener noreferrer">Écrire sur WhatsApp</a>}
              {contact.email && <a className="block break-all py-1.5 text-ivoire/85 hover:text-or-clair" href={`mailto:${contact.email}`}>{contact.email}</a>}
              {contact.address && <p className="py-1.5 text-ivoire/85">{contact.address}</p>}
            </address>
          </div>
        </div>
      </div>
      <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-5 border-t border-ivoire/15 py-7 text-sm text-ivoire/75"><p>© {new Date().getFullYear()} {brand.name}. Tous droits réservés.</p><a href="https://www.221.digital/" target="_blank" rel="noopener" aria-label="Développé par 221 Digital" className="group flex items-center gap-4 rounded-sm transition-colors duration-300 hover:text-ivoire"><span className="border-r border-ivoire/20 pr-4">Développé par</span><img src="/brand/221-digital.webp" alt="221 Digital" width={440} height={89} loading="lazy" className="h-8 w-auto opacity-85 transition-opacity duration-300 group-hover:opacity-100" /></a></div>
    </footer>
  );
}
