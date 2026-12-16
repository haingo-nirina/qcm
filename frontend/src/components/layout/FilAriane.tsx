"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useLangue } from "@/i18n/client";
import { lien } from "@/i18n/liens";

/**
 * Fil d'Ariane des bannières de page : « Accueil › [parent ›] page ».
 * Composant client, car PageHero sert aussi dans la page d'erreur (client).
 */
export function FilAriane({ parent, children }: { parent?: { href: string; label: string }; children: ReactNode }) {
  const { lang, t } = useLangue();
  return (
    <nav aria-label={t.commun.filAriane} className="crumb up d1 text-sm text-mist">
      <Link href={lien(lang, "/")}>{t.navigation.accueil}</Link> <span aria-hidden="true">›</span>{" "}
      {parent && (
        <>
          <Link href={lien(lang, parent.href)}>{parent.label}</Link> <span aria-hidden="true">›</span>{" "}
        </>
      )}
      {children}
    </nav>
  );
}
