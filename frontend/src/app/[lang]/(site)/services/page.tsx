import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { ProcessSection } from "@/components/services/ProcessSection";
import { ServiceDetail } from "@/components/services/ServiceDetail";
import { CtaBanner } from "@/components/ui/CtaBanner";
import { getServices } from "@/content/services";
import { estLangue } from "@/i18n/config";
import { alternatesPage } from "@/i18n/liens";
import { dictionnaire, getTraductions } from "@/i18n/serveur";

export async function generateMetadata({ params }: PageProps<"/[lang]/services">): Promise<Metadata> {
  const { lang } = await params;
  if (!estLangue(lang)) return {};
  const { services } = dictionnaire(lang);
  return {
    title: services.metaTitre,
    description: services.metaDescription,
    alternates: alternatesPage(lang, "/services"),
  };
}

export default async function ServicesPage() {
  const { lang, t } = await getTraductions();
  const s = t.services;
  const services = getServices(lang);
  return (
    <>
      <PageHero
        crumb={t.navigation.services}
        title={s.titre}
        intro={s.intro}
        image="/assets/handshake.jpg"
        position="50% 45%"
        shade={0.45}
        titleMaxWidth={760}
      >
        <div className="up d3 flex max-w-[680px] flex-col gap-3 text-base leading-[1.6] text-sky">
          <p className="m-0">{s.texte1}</p>
          <p className="m-0">{s.texte2}</p>
        </div>
      </PageHero>

      <section aria-label={s.detailAria} className="section-x bg-white py-[100px]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-[90px]">
          {services.map((service, i) => (
            <ServiceDetail key={service.numero} service={service} inverse={i % 2 === 1} />
          ))}
        </div>
      </section>

      <ProcessSection />

      <CtaBanner title={s.ctaTitre} text={s.ctaTexte} />
    </>
  );
}
