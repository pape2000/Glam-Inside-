import { getCategories, pickProducts, type Category } from "@/lib/shop";
import { getSettings } from "@/lib/settings";
import { dbReady } from "@/lib/db";
import { MotionRoot } from "@/components/shop/motion";
import { Header } from "@/components/shop/header";
import { Footer } from "@/components/shop/footer";
import { CartDrawer } from "@/components/shop/cart-ui";
import { Presence } from "@/components/shop/presence";
import { Analytics } from "@/components/shop/analytics";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [s, cats, promo] = await Promise.all([getSettings(), getCategories(), pickProducts({ mode: "promo", limit: 1 })]);
  const slim = (c: Category) => ({ name: c.name, slug: c.slug, count: c.count, image: c.image_id, about: c.description });
  return (
    <MotionRoot value={s.motion} style={{ "--haut": s.brand.announcement ? "7.35rem" : "4.8rem" } as React.CSSProperties}>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-noir focus:px-5 focus:py-3 focus:text-ivoire">Aller au contenu</a>
      <Header nav={cats.map((c) => ({ ...slim(c), children: c.children.map(slim) }))} brand={{ name: s.brand.name, logo: s.brand.mark, announcement: s.brand.announcement }} hasPromo={promo.length > 0} />
      <main id="contenu">{dbReady ? children : <Pending />}</main>
      <Footer s={s} cats={cats} /><CartDrawer /><Presence initial={s.visitors} /><Analytics pixels={s.pixels} />
    </MotionRoot>
  );
}
const Pending = () => <section className="wrap grid min-h-[70vh] place-content-center py-24 text-center"><h1 className="t2">La boutique ouvre bientôt</h1><p className="mx-auto mt-5 max-w-md text-pierre">Les vitrines sont prêtes. Il reste à relier la base de données du site pour afficher les collections.</p></section>;
