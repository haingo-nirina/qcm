import type { Metadata } from "next";
import { DestinationTabs } from "@/components/destinations/DestinationTabs";
import { PageHero } from "@/components/layout/PageHero";
import { CtaBanner } from "@/components/ui/CtaBanner";
import { getDestinations } from "@/content/destinations";
import { estLangue } from "@/i18n/config";
import { alternatesPage } from "@/i18n/liens";
import { dictionnaire, getTraductions } from "@/i18n/serveur";

export async function generateMetadata({ params }: PageProps<"/[lang]/destinations">): Promise<Metadata> {
  const { lang } = await params;
  if (!estLangue(lang)) return {};
  const { destinations } = dictionnaire(lang);
  return {
    title: destinations.metaTitre,
    description: destinations.metaDescription,
    alternates: alternatesPage(lang, "/destinations"),
  };
}

export default async function DestinationsPage() {
  const { lang, t } = await getTraductions();
  const d = t.destinations;
  return (
    <>
      <PageHero
        crumb={t.navigation.destinations}
        title={d.titre}
        intro={d.intro}
        image="/assets/hero.jpg"
        position="50% 40%"
      />

      <section aria-labelledby="titre-pays" className="section-x bg-page py-[100px]">
        <DestinationTabs destinations={getDestinations(lang)} />
      </section>

      <CtaBanner title={d.ctaTitre} text={d.ctaTexte} />
    </>
  );
}
