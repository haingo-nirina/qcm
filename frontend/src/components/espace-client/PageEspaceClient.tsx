import type { ReactNode } from "react";
import { PageHero } from "@/components/layout/PageHero";

type Props = {
  crumb: string;
  title: string;
  intro: string;
  /** Carte plus large (tableau de bord) */
  large?: boolean;
  children: ReactNode;
};

/** Habillage commun des pages de l'espace client : bannière, puis une carte blanche qui la chevauche. */
export function PageEspaceClient({ crumb, title, intro, large, children }: Props) {
  return (
    <>
      <PageHero
        crumb={crumb}
        parent={crumb === "Espace client" ? undefined : { href: "/espace-client", label: "Espace client" }}
        title={title}
        intro={intro}
        image="/assets/entrepot-entree.jpg"
        position="50% 55%"
        compact
        paddingBottom={80}
      />
      <section aria-label={title} className="section-x relative bg-page pb-[100px] pt-12 sm:pt-16">
        <div className="container-qcm relative z-[3]">
          <div
            className={`up d3 mx-auto rounded-[28px] shadow-[0_30px_80px_rgba(10,36,99,.18)] ${
              large ? "max-w-[1600px] bg-page px-4 py-6 sm:px-7 sm:py-8" : "max-w-[560px] bg-white px-5 py-8 sm:px-9 sm:py-10"
            }`}
          >
            {children}
          </div>
        </div>
      </section>
    </>
  );
}
