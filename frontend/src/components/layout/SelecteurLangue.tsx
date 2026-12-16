"use client";

import { usePathname } from "next/navigation";
import { useLangue } from "@/i18n/client";
import { langues, nomsLangues } from "@/i18n/config";
import { cheminSansLangue, lien } from "@/i18n/liens";
import { cn } from "@/lib/cn";

/**
 * Bascule FR | EN : renvoie vers la même page dans l'autre langue (/contact ↔ /en/contact).
 * Lien classique (<a>) : changer de langue recharge la page, pour mettre à jour <html lang>.
 */
export function SelecteurLangue({ className }: { className?: string }) {
  const { lang, t } = useLangue();
  const chemin = cheminSansLangue(usePathname());

  return (
    <div
      role="group"
      aria-label={t.entete.choixLangue}
      className={cn(
        "flex shrink-0 items-center rounded-full border-[1.5px] border-white/60 bg-white/10 p-1 text-[13px] font-semibold backdrop-blur-md",
        className,
      )}
    >
      {langues.map((l) =>
        l === lang ? (
          <span
            key={l}
            aria-current="true"
            className="flex h-8 min-w-9 items-center justify-center rounded-full bg-orange px-2 text-navy-deep"
          >
            <span aria-hidden="true">{nomsLangues[l].court}</span>
            <span className="sr-only">{nomsLangues[l].long}</span>
          </span>
        ) : (
          <a
            key={l}
            href={lien(l, chemin)}
            hrefLang={l}
            lang={l}
            className="flex h-8 min-w-9 items-center justify-center rounded-full px-2 text-white no-underline hover:bg-white/15 hover:text-white"
          >
            <span aria-hidden="true">{nomsLangues[l].court}</span>
            <span className="sr-only">{nomsLangues[l].long}</span>
          </a>
        ),
      )}
    </div>
  );
}
