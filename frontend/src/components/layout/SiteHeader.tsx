"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { navigation } from "@/content/navigation";
import { lienWhatsApp } from "@/lib/whatsapp";
import { Icon } from "@/components/ui/Icon";
import { images } from "@/lib/images";
import { cn } from "@/lib/cn";
import { useDefile } from "@/lib/useDefile";
import { initiales } from "@/lib/initiales";
import { getSession } from "@/services/auth";
import { useLangue } from "@/i18n/client";
import { cheminSansLangue, lien } from "@/i18n/liens";
import { SelecteurLangue } from "./SelecteurLangue";

function estActif(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * En-tête commun, posé par-dessus la bannière de chaque page (fond bleu nuit / photo).
 * Menu complet sur grand écran, menu « hamburger » en dessous de 1280 px.
 * Il reste fixé en haut : dès qu'on défile, il se réduit et prend un fond bleu nuit.
 */
export function SiteHeader() {
  const { lang, t } = useLangue();
  // Chemin sans préfixe de langue (/en/contact → /contact) : identique côté serveur et navigateur.
  const pathname = cheminSansLangue(usePathname());
  const [ouvert, setOuvert] = useState(false);
  const boutonRef = useRef<HTMLButtonElement>(null);
  // Au défilement : en-tête plus compact, sur fond bleu nuit avec une ombre.
  const compact = useDefile(40);
  const plein = compact || ouvert;
  // Client connecté : le bouton du menu mène à son espace ; sinon, à la connexion.
  // Initiale du client connecté (null : pas connecté), affichée dans un rond orange à la place de l'icône.
  const [initiale, setInitiale] = useState<string | null>(null);
  const connecte = initiale !== null;
  useEffect(() => {
    let actif = true;
    getSession()
      .then((s) => actif && setInitiale(s ? initiales(s.utilisateur.prenom ?? s.utilisateur.nom).slice(0, 1) : null))
      .catch(() => {});
    return () => {
      actif = false;
    };
  }, [pathname]);
  const compte = connecte
    ? { href: "/espace-client", label: t.entete.monEspaceClient }
    : { href: "/espace-client/connexion", label: t.entete.connexion };

  // Ferme le menu mobile à chaque changement de page.
  const [pageVue, setPageVue] = useState(pathname);
  if (pageVue !== pathname) {
    setPageVue(pathname);
    setOuvert(false);
  }

  // Touche Échap : ferme le menu et rend le focus au bouton.
  useEffect(() => {
    if (!ouvert) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOuvert(false);
        boutonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [ouvert]);

  return (
    <header
      id="haut"
      className={cn(
        "fixed inset-x-0 top-0 z-40 text-white transition-[background-color,box-shadow,backdrop-filter] duration-300",
        plein
          ? "bg-navy-deep/92 shadow-[0_10px_30px_rgba(6,26,71,.35)] backdrop-blur-md"
          : "bg-transparent",
      )}
    >
      <nav
        aria-label={t.entete.navigationPrincipale}
        className={cn(
          "section-x container-qcm flex items-center justify-between gap-[18px] transition-[padding] duration-300",
          compact ? "py-2.5" : "py-[22px]",
        )}
      >
        <Link
          href={lien(lang, "/")}
          aria-label={t.entete.logoAccueil}
          className="flex items-center rounded-[18px] bg-white px-3.5 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,.18)]"
        >
          <Image
            {...images.logo}
            alt={t.entete.logoAlt}
            preload
            sizes="130px"
            className={cn(
              "block w-auto transition-[height] duration-300",
              compact ? "h-10 sm:h-12" : "h-12 sm:h-16",
            )}
          />
        </Link>

        {/* Grand écran */}
        <div className="hidden flex-wrap items-center gap-6 text-[15px] font-medium xl:flex">
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={lien(lang, item.href)}
              className="nav-link"
              aria-current={estActif(pathname, item.href) ? "page" : undefined}
            >
              {t.navigation[item.cle]}
            </Link>
          ))}
          {/* Entre 1280 et 1400 px, le menu est plein : icône seule (le libellé reste lu par les lecteurs d'écran) */}
          <SelecteurLangue />
          <Link
            href={lien(lang, compte.href)}
            title={compte.label}
            className="btn btn-sm border-[1.5px] border-white/60 bg-white/10 text-white hover:bg-white/20 max-[1399px]:h-11 max-[1399px]:w-11 max-[1399px]:p-0"
            aria-current={estActif(pathname, "/espace-client") ? "page" : undefined}
          >
            {connecte ? <Pastille initiale={initiale} /> : <Icon name="compte" size={18} />}
            <span className="max-[1399px]:sr-only">{compte.label}</span>
          </Link>
          <a className="btn btn-o btn-sm" href={lienWhatsApp(t.whatsapp.devis)} target="_blank" rel="noopener noreferrer">
            {t.commun.discussionWhatsApp}
          </a>
        </div>

        {/* Mobile / tablette : langue toujours visible, à côté du bouton du menu */}
        <div className="flex items-center gap-3 xl:hidden">
        <SelecteurLangue />
        <button
          ref={boutonRef}
          type="button"
          className="flex h-12 w-12 items-center justify-center rounded-full border-[1.5px] border-white/60 bg-white/10 text-white backdrop-blur-md xl:hidden"
          aria-expanded={ouvert}
          aria-controls="menu-mobile"
          aria-label={ouvert ? t.entete.fermerMenu : t.entete.ouvrirMenu}
          onClick={() => setOuvert((o) => !o)}
        >
          <Icon name={ouvert ? "fermer" : "menu"} size={24} strokeWidth={2.2} />
        </button>
        </div>
      </nav>

      <div
        id="menu-mobile"
        hidden={!ouvert}
        className="section-x max-h-[calc(100dvh-90px)] overflow-y-auto pb-4 xl:hidden"
      >
        <div className="pop container-qcm flex flex-col gap-1 rounded-3xl border border-white/15 bg-navy-deep/95 p-4 shadow-[0_30px_60px_rgba(0,0,0,.35)] backdrop-blur-md">
          {navigation.map((item) => {
            const actif = estActif(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={lien(lang, item.href)}
                aria-current={actif ? "page" : undefined}
                className={`flex min-h-12 items-center rounded-xl px-4 text-base font-medium no-underline hover:bg-white/10 ${
                  actif ? "bg-white/10 text-orange-light" : "text-white"
                }`}
              >
                {actif && <span aria-hidden="true" className="mr-3 h-5 w-1 rounded bg-orange" />}
                {t.navigation[item.cle]}
              </Link>
            );
          })}
          <Link
            href={lien(lang, compte.href)}
            aria-current={estActif(pathname, "/espace-client") ? "page" : undefined}
            className="btn mt-2 border-[1.5px] border-white/60 bg-white/10 text-white"
          >
            {connecte ? <Pastille initiale={initiale} /> : <Icon name="compte" size={20} />}
            {compte.label}
          </Link>
          <a
            className="btn btn-o"
            href={lienWhatsApp(t.whatsapp.devis)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="whatsapp" size={20} />
            {t.commun.discussionWhatsApp}
          </a>
        </div>
      </div>
    </header>
  );
}

/** Rond orange avec l'initiale du client connecté (repère « Mon espace client » dans l'en-tête). */
function Pastille({ initiale }: { initiale: string | null }) {
  return (
    <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-orange font-display text-[13px] font-bold text-navy-deep">
      {initiale}
    </span>
  );
}
