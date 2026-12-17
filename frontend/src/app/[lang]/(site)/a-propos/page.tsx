import type { Metadata } from "next";
import { DepotAddress } from "@/components/about/DepotAddress";
import { Engagements } from "@/components/about/Engagements";
import { Presentation } from "@/components/about/Presentation";
import { TeamGrid } from "@/components/about/TeamGrid";
import { PageHero } from "@/components/layout/PageHero";
import { estLangue } from "@/i18n/config";
import { alternatesPage } from "@/i18n/liens";
import { dictionnaire, getDictionnaire } from "@/i18n/serveur";

export async function generateMetadata({ params }: PageProps<"/[lang]/a-propos">): Promise<Metadata> {
  const { lang } = await params;
  if (!estLangue(lang)) return {};
  const { apropos } = dictionnaire(lang);
  return {
    title: apropos.metaTitre,
    description: apropos.metaDescription,
    alternates: alternatesPage(lang, "/a-propos"),
  };
}

export default async function AProposPage() {
  const t = await getDictionnaire();
  return (
    <>
      <PageHero
        crumb={t.navigation.aPropos}
        title={t.apropos.titre}
        intro={t.apropos.intro}
        image="/assets/handshake.jpg"
        position="85% 70%"
      />
      <div className="section-x bg-white py-[100px]">
        <div className="container-qcm flex flex-col gap-[100px]">
          <Presentation />
          <Engagements />
          <TeamGrid />
          <DepotAddress />
        </div>
      </div>
    </>
  );
}
