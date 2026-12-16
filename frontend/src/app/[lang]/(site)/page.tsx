import type { Metadata } from "next";
import { AboutPreview } from "@/components/home/AboutPreview";
import { DepartsTable } from "@/components/home/DepartsTable";
import { DestinationsPreview } from "@/components/home/DestinationsPreview";
import { HomeHero } from "@/components/home/HomeHero";
import { ServicesPreview } from "@/components/home/ServicesPreview";
import { TestimonialsPreview } from "@/components/home/TestimonialsPreview";
import { WhyChooseUs } from "@/components/home/WhyChooseUs";
import { CtaBanner } from "@/components/ui/CtaBanner";
import { estLangue } from "@/i18n/config";
import { alternatesPage } from "@/i18n/liens";
import { dictionnaire, getDictionnaire } from "@/i18n/serveur";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!estLangue(lang)) return {};
  const { accueil } = dictionnaire(lang);
  return {
    title: { absolute: accueil.metaTitre },
    description: accueil.metaDescription,
    alternates: alternatesPage(lang, "/"),
  };
}

export default async function AccueilPage() {
  const t = await getDictionnaire();
  return (
    <>
      <HomeHero />
      <ServicesPreview />
      <DepartsTable />
      <DestinationsPreview />
      <AboutPreview />
      <WhyChooseUs />
      <TestimonialsPreview />
      <CtaBanner variant="accueil" title={t.accueil.cta.titre} text={t.accueil.cta.texte} />
    </>
  );
}
