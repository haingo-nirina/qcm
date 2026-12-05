"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChampMotDePasse } from "@/components/ui/ChampMotDePasse";
import { Icon } from "@/components/ui/Icon";
import { FACEBOOK_APP_ID } from "@/lib/facebook-sdk";
import { images } from "@/lib/images";
import { BoutonFacebook } from "./BoutonFacebook";
import { BoutonGoogle } from "./BoutonGoogle";

/**
 * Inscription par e-mail dans cette fenêtre : pas encore branchée sur l'API.
 * Passer à true quand ses routes existeront.
 */
const AUTRES_CONNEXIONS = false;

type Props = {
  ouverte: boolean;
  /** Titre de la fenêtre (par défaut : « Connectez-vous pour commenter ») */
  titre?: string;
  onFermer: () => void;
  /** Jeton renvoyé par Google, à vérifier par l'API. */
  onGoogle: (credential: string) => Promise<void>;
  /** Jeton d'accès renvoyé par Facebook, à vérifier par l'API. */
  onFacebook: (accessToken: string) => Promise<void>;
};

const labelCls = "flex flex-col gap-1.5 text-sm font-semibold text-body";

/**
 * Fenêtre « Connectez-vous pour commenter » (élément <dialog> natif : focus piégé,
 * touche Échap, arrière-plan inerte). Connexion Google et Facebook (le bouton Facebook
 * n'apparaît que si NEXT_PUBLIC_FACEBOOK_APP_ID est défini) ; e-mail à venir.
 */
export function LoginModal({ ouverte, titre = "Connectez-vous pour commenter", onFermer, onGoogle, onFacebook }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"inscription" | "connexion">("inscription");
  const [enCours, setEnCours] = useState<"google" | "facebook" | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (ouverte && !d.open) d.showModal();
    if (!ouverte && d.open) d.close();
  }, [ouverte]);

  async function connecter(fournisseur: "google" | "facebook", envoi: () => Promise<void>) {
    setEnCours(fournisseur);
    setErreur(null);
    try {
      await envoi();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La connexion a échoué. Réessayez.");
    } finally {
      setEnCours(null);
    }
  }
  const avecGoogle = (credential: string) => connecter("google", () => onGoogle(credential));
  const avecFacebook = (accessToken: string) => connecter("facebook", () => onFacebook(accessToken));

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setInfo("L’inscription par e-mail sera bientôt disponible.");
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="titre-connexion"
      onClose={onFermer}
      // clic sur le fond assombri = fermer
      onClick={(e) => {
        if (e.target === e.currentTarget) onFermer();
      }}
      className="login-dialog densite m-auto w-[calc(100%-32px)] max-w-[440px] overflow-visible rounded-3xl bg-transparent p-0"
    >
      <div className="pop relative flex flex-col gap-3.5 rounded-3xl bg-white px-6 py-8 shadow-[0_40px_100px_rgba(0,0,0,.35)] sm:px-7">
        <button
          type="button"
          onClick={onFermer}
          aria-label="Fermer"
          className="absolute right-3.5 top-3.5 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-page text-navy"
        >
          <Icon name="fermer" size={18} strokeWidth={2.2} />
        </button>
        <Image {...images.logo} alt="Quick Cargo Madagascar" sizes="114px" className="h-14 w-auto self-start" />
        <h2 id="titre-connexion" className="m-0 mt-1 text-[22px] text-navy">
          {titre}
        </h2>
        <p className="m-0 mb-1.5 text-sm text-subtle">Une seule fois, en quelques secondes.</p>

        {ouverte && <BoutonGoogle onJeton={avecGoogle} />}
        {ouverte && FACEBOOK_APP_ID && <BoutonFacebook onJeton={avecFacebook} disabled={enCours !== null} />}
        {enCours !== null && (
          <p role="status" className="m-0 text-center text-sm text-subtle">
            Connexion…
          </p>
        )}
        {erreur && (
          <p role="alert" className="m-0 text-center text-sm text-[#B42318]">
            {erreur}
          </p>
        )}

        {AUTRES_CONNEXIONS ? (
          <>
        <div className="my-1 flex items-center gap-3 text-[13px] text-subtle">
          <span aria-hidden="true" className="h-px flex-1 bg-line" />
          ou avec votre e-mail
          <span aria-hidden="true" className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-2.5">
          {mode === "inscription" && (
            <label className={labelCls}>
              Nom
              <input className="field font-normal" type="text" name="nom" autoComplete="name" placeholder="Votre nom" required />
            </label>
          )}
          <label className={labelCls}>
            E-mail
            <input
              className="field font-normal"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="vous@exemple.com"
              required
            />
          </label>
          <label className={labelCls}>
            Mot de passe
            <ChampMotDePasse
              className="field font-normal"
              name="mdp"
              autoComplete={mode === "inscription" ? "new-password" : "current-password"}
              placeholder="8 caractères minimum"
              minLength={8}
              required
            />
          </label>
          <button type="submit" className="btn btn-n mt-1" disabled={enCours !== null}>
            {mode === "inscription" ? "Créer mon compte" : "Se connecter"}
          </button>
        </form>

        <p className="m-0 text-center text-sm text-muted">
          {mode === "inscription" ? (
            <>
              Déjà inscrit&nbsp;?{" "}
              <button type="button" className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-navy underline" onClick={() => setMode("connexion")}>
                Se connecter
              </button>
            </>
          ) : (
            <>
              Pas encore de compte&nbsp;?{" "}
              <button type="button" className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-navy underline" onClick={() => setMode("inscription")}>
                Créer un compte
              </button>
            </>
          )}{" "}
          ·{" "}
          <button
            type="button"
            className="cursor-pointer border-0 bg-transparent p-0 text-navy underline"
            onClick={() => setInfo("La réinitialisation du mot de passe sera disponible avec la mise en ligne des comptes.")}
          >
            Mot de passe oublié
          </button>
        </p>
          </>
        ) : (
          !FACEBOOK_APP_ID && (
            <p className="m-0 text-center text-[13px] text-subtle">Connexion avec Facebook : bientôt disponible.</p>
          )
        )}
        {info && (
          <p role="status" className="m-0 text-center text-[13px] text-subtle">
            {info}
          </p>
        )}
        <p className="m-0 text-xs leading-normal text-subtle">
          En continuant, vous acceptez notre{" "}
          <Link href="/confidentialite" className="underline" onClick={onFermer}>
            politique de confidentialité
          </Link>
          . Votre numéro et votre e-mail ne sont jamais affichés publiquement.
        </p>
      </div>
    </dialog>
  );
}
