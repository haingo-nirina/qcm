import type { Metadata } from "next";
import { ContactInfo } from "@/components/contact/ContactInfo";
import { QuoteForm } from "@/components/contact/QuoteForm";
import { PageHero } from "@/components/layout/PageHero";
import { MapPlaceholder } from "@/components/ui/MapPlaceholder";
import { estLangue } from "@/i18n/config";
import { alternatesPage } from "@/i18n/liens";
import { dictionnaire, getDictionnaire } from "@/i18n/serveur";

export async function generateMetadata({ params }: PageProps<"/[lang]/contact">): Promise<Metadata> {
  const { lang } = await params;
  if (!estLangue(lang)) return {};
  const { contact } = dictionnaire(lang);
  return {
    title: contact.metaTitre,
    description: contact.metaDescription,
    alternates: alternatesPage(lang, "/contact"),
  };
}

export default async function ContactPage() {
  const t = await getDictionnaire();
  return (
    <>
      <PageHero
        crumb={t.navigation.contact}
        title={t.contact.titre}
        intro={t.contact.intro}
        image="/assets/entrepot-entree.jpg"
        position="50% 55%"
        compact
        paddingBottom={80}
      />

      <section aria-label={t.contact.sectionAria} className="section-x relative bg-page pb-[100px] pt-12 sm:pt-16">
        <div className="container-qcm relative z-[3] flex flex-wrap gap-8">
          <div className="up d3 min-w-0 flex-[1.4_1_520px] rounded-[28px] bg-white px-5 py-8 shadow-[0_30px_80px_rgba(10,36,99,.18)] sm:px-9 sm:py-10">
            <QuoteForm />
          </div>
          <div className="up d3 min-w-0 flex-[1_1_340px]">
            <ContactInfo />
          </div>
        </div>

        <div className="rv container-qcm mt-10 overflow-hidden rounded-[28px]">
          <MapPlaceholder variant="bloc" label={t.contact.carte} className="min-h-[300px]" />
        </div>
      </section>
    </>
  );
}
