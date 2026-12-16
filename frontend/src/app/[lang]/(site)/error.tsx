"use client";

import Link from "next/link";
import { useEffect } from "react";
import { PageHero } from "@/components/layout/PageHero";
import { Icon } from "@/components/ui/Icon";
import { useLangue } from "@/i18n/client";
import { lien } from "@/i18n/liens";
import { lienWhatsApp } from "@/lib/whatsapp";

/**
 * Page d'erreur du site public (API injoignable, bug inattendu…).
 * L'en-tête et le pied de page restent affichés ; le visiteur peut réessayer ou nous écrire.
 */
export default function Erreur({ error, retry }: { error: unknown; retry: () => void }) {
  const { lang, t } = useLangue();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <PageHero
        crumb={t.erreur.fil}
        title={t.erreur.titre}
        intro={t.erreur.intro}
        image="/assets/entrepot-entree.jpg"
        position="50% 50%"
        compact
      />
      <div className="section-x flex flex-wrap justify-center gap-4 bg-page py-20">
        <button type="button" className="btn btn-n" onClick={() => retry()}>
          {t.erreur.reessayer}
        </button>
        <Link className="btn btn-l" href={lien(lang, "/")}>
          {t.commun.retourAccueil}
        </Link>
        <a className="btn btn-o" href={lienWhatsApp(t.whatsapp.devis)} target="_blank" rel="noopener noreferrer">
          <Icon name="whatsapp" size={20} />
          {t.erreur.whatsapp}
        </a>
      </div>
    </>
  );
}
