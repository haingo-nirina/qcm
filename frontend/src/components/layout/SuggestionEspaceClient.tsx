"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { getSession } from "@/services/auth";

/** L'encart apparaît sur tout le site public, sauf dans l'espace client lui-même (connexion, inscription…). */
const estEspaceClient = (chemin: string) =>
  chemin === "/espace-client" || chemin.startsWith("/espace-client/");
const DELAI_MS = 30_000;
const SEUIL_DEFILEMENT = 0.5;
const CLE = "qcm_suggestion_espace_client";
const CLE_AFFICHEE = "qcm_suggestion_espace_client_affichee";
const SILENCE_MS = 30 * 24 * 60 * 60 * 1000;

function dejaVu(): boolean {
  try {
    const t = Number(localStorage.getItem(CLE));
    return Number.isFinite(t) && t > 0 && Date.now() - t < SILENCE_MS;
  } catch {
    return false;
  }
}

function memoriser() {
  try {
    localStorage.setItem(CLE, String(Date.now()));
    sessionStorage.removeItem(CLE_AFFICHEE);
  } catch {
    /* navigation privée : l'encart pourra réapparaître, sans gravité */
  }
}

/**
 * Déjà apparu pendant cette visite, sans être fermé : on le réaffiche tout de suite (rechargement, autre page).
 * « complet » : bandeau entier ; « reduit » : petite barre sur mobile, après un changement de page.
 */
type Format = "complet" | "reduit";

function dejaAffichee(): Format | null {
  try {
    const v = sessionStorage.getItem(CLE_AFFICHEE);
    return v === "complet" || v === "reduit" ? v : null;
  } catch {
    return null;
  }
}

function noterAffichage(format: Format) {
  try {
    sessionStorage.setItem(CLE_AFFICHEE, format);
  } catch {
    /* sans gravité */
  }
}

/**
 * Encart discret (non bloquant) qui fait découvrir l'espace client aux visiteurs.
 * Apparaît après 30 s ou à mi-page, sur n'importe quelle page du site, puis reste affiché d'une page
 * à l'autre jusqu'à ce que le visiteur le ferme : il ne revient alors pas avant 30 jours.
 * Sur mobile, dès la page suivante, il se réduit en une fine barre à gauche du bouton WhatsApp
 * (qui reste visible). Jamais pour un client connecté, ni dans l'espace client.
 */
export function SuggestionEspaceClient() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [reduit, setReduit] = useState(false);
  const pageCible = !estEspaceClient(pathname);

  useEffect(() => {
    // En développement : ?suggestion=1 oublie la fermeture et affiche l'encart tout de suite (pour tester).
    if (process.env.NODE_ENV === "development" && new URLSearchParams(window.location.search).has("suggestion")) {
      try {
        localStorage.removeItem(CLE);
        sessionStorage.setItem(CLE_AFFICHEE, "complet");
      } catch {
        /* sans gravité */
      }
    }
    if (!pageCible || dejaVu()) return;
    let actif = true;
    let declenche = false;
    let minuteur: number | undefined;

    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY / max >= SEUIL_DEFILEMENT) declencher();
    };
    const nettoyer = () => {
      window.clearTimeout(minuteur);
      window.removeEventListener("scroll", onScroll);
    };
    function declencher() {
      if (declenche) return;
      declenche = true;
      nettoyer();
      getSession()
        .then((s) => {
          if (actif && !s && !dejaVu()) {
            const format = dejaAffichee() ?? "complet";
            noterAffichage(format);
            setReduit(format === "reduit");
            setVisible(true);
          }
        })
        .catch(() => {});
    }

    if (dejaAffichee()) {
      declencher();
    } else {
      minuteur = window.setTimeout(declencher, DELAI_MS);
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    return () => {
      actif = false;
      nettoyer();
    };
  }, [pageCible]);

  // Changement de page alors qu'il est affiché : il passe au format réduit (sur mobile seulement).
  const [pageVue, setPageVue] = useState(pathname);
  if (pageVue !== pathname) {
    setPageVue(pathname);
    if (visible && !reduit) {
      setReduit(true);
      noterAffichage("reduit");
    }
  }

  const fermer = () => {
    memoriser();
    setVisible(false);
  };

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && fermer();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible]);

  // Il reste affiché d'une page à l'autre ; seulement masqué (sans être mémorisé) dans l'espace client.
  if (!visible || !pageCible) return null;

  return (
    <>
      {reduit ? (
        <aside
          aria-label="Suggestion : créer votre espace client"
          className="fixed bottom-6 left-4 right-[100px] z-[60] flex h-[62px] items-center gap-1 rounded-full border border-black/5 bg-white pl-2 pr-1 shadow-[0_12px_30px_rgba(6,26,71,.22)] [animation:up_.4s_ease_both] sm:hidden motion-reduce:animate-none"
        >
          <Link
            href="/espace-client/inscription"
            onClick={memoriser}
            className="flex h-full min-w-0 flex-1 items-center gap-2.5 font-display text-[14px] font-semibold text-navy no-underline"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange/15 text-orange">
              <Icon name="carton" size={20} />
            </span>
            <span className="truncate">Créer mon espace</span>
            <Icon name="fleche" size={16} className="shrink-0 text-orange" />
          </Link>
          <button
            type="button"
            onClick={fermer}
            aria-label="Fermer la suggestion"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-subtle hover:bg-soft hover:text-navy"
          >
            <Icon name="fermer" size={16} />
          </button>
        </aside>
      ) : null}
      <aside
        role="dialog"
        aria-labelledby="suggestion-espace-titre"
        aria-describedby="suggestion-espace-texte"
        className={`${reduit ? "hidden sm:block " : ""}fixed inset-x-0 bottom-0 z-[60] rounded-t-3xl border border-black/5 bg-white p-5 shadow-[0_-12px_40px_rgba(6,26,71,.18)] [animation:up_.5s_ease_both] sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-[370px] sm:rounded-3xl sm:shadow-[0_20px_50px_rgba(6,26,71,.25)] motion-reduce:animate-none`}
      >
        <button
          type="button"
          onClick={fermer}
          aria-label="Fermer la suggestion"
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-subtle transition-colors hover:bg-soft hover:text-navy"
        >
          <Icon name="fermer" size={18} />
        </button>

        <div className="flex items-start gap-4 pr-8">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange/15 text-orange">
            <Icon name="carton" size={24} />
          </span>
          <div>
            <h2
              id="suggestion-espace-titre"
              className="m-0 text-[17px] leading-snug text-navy"
            >
              Suivez vos colis en temps réel
            </h2>
            <p
              id="suggestion-espace-texte"
              className="m-0 mt-1.5 text-sm text-body"
            >
              Créez votre espace client gratuit : shipping mark personnel, suivi
              de vos envois Chine, Dubaï, Indonésie et Inde, à chaque étape.
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <Link
            href="/espace-client/inscription"
            onClick={memoriser}
            className="btn btn-o btn-sm flex-1"
          >
            Créer mon espace
            <Icon name="fleche" size={18} />
          </Link>
          <button type="button" onClick={fermer} className="btn btn-l btn-sm">
            Plus tard
          </button>
        </div>
      </aside>
    </>
  );
}
