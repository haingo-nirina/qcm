import type { Metadata } from "next";
import { FaqAccordion } from "@/components/faq/FaqAccordion";
import { PageHero } from "@/components/layout/PageHero";
import { getFaq } from "@/content/faq";
import { estLangue } from "@/i18n/config";
import { alternatesPage } from "@/i18n/liens";
import { dictionnaire, getTraductions } from "@/i18n/serveur";
import { lienWhatsApp } from "@/lib/whatsapp";

export async function generateMetadata({ params }: PageProps<"/[lang]/faq">): Promise<Metadata> {
  const { lang } = await params;
  if (!estLangue(lang)) return {};
  const { faq } = dictionnaire(lang);
  return {
    title: faq.metaTitre,
    description: faq.metaDescription,
    alternates: alternatesPage(lang, "/faq"),
  };
}

export default async function FaqPage() {
  const { lang, t } = await getTraductions();
  const faq = getFaq(lang);
  /** Données structurées FAQ (résultats enrichis Google), dans la langue de la page. */
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: lang,
    mainEntity: faq.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.reponse },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }}
      />
      <PageHero
        crumb={t.navigation.faq}
        title={t.faq.titre}
        intro={t.faq.intro}
        image="/assets/hero.jpg"
        position="80% 15%"
      />

      <section aria-labelledby="titre-faq" className="section-x bg-white py-[100px]">
        <div className="container-qcm flex flex-wrap gap-12">
          <div className="rv flex min-w-0 flex-[1_1_320px] flex-col gap-4">
            <span className="eyebrow">{t.faq.surtitre}</span>
            <h2 id="titre-faq" className="m-0 text-[clamp(2rem,3.2vw,2.6rem)] leading-[1.15] text-navy">
              {t.faq.titre}
            </h2>
            <p className="m-0 leading-[1.7] text-muted">{t.faq.texte}</p>
            <a className="btn btn-o self-start" href={lienWhatsApp(t.whatsapp.devis)} target="_blank" rel="noopener noreferrer">
              {t.faq.poser}
            </a>
          </div>
          <div className="rv min-w-0 flex-[2_1_560px]">
            <FaqAccordion items={faq} />
          </div>
        </div>
      </section>
    </>
  );
}
