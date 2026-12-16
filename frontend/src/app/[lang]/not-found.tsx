import type { Metadata } from "next";
import { lien } from "@/i18n/liens";
import { getTraductions } from "@/i18n/serveur";
import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTraductions();
  return { title: t.introuvable.titre, robots: { index: false } };
}

export default async function NotFound() {
  const { lang, t } = await getTraductions();
  // Page affichée hors du groupe (site) : elle pose elle-même l'en-tête et le pied de page.
  return (
    <>
      <SiteHeader />
      <main id="contenu" tabIndex={-1} className="outline-none">
      <PageHero
        crumb={t.introuvable.titre}
        title={t.introuvable.titre}
        intro={t.introuvable.intro}
        image="/assets/hero.jpg"
        position="50% 40%"
        compact
      />
      <div className="section-x flex flex-wrap justify-center gap-4 bg-page py-20">
        <Link className="btn btn-n" href={lien(lang, "/")}>
          {t.commun.retourAccueil}
        </Link>
        <Link className="btn btn-o" href={lien(lang, "/contact")}>
          {t.commun.nousContacter}
        </Link>
      </div>
      </main>
      <SiteFooter />
    </>
  );
}
