"use client";

import { useEffect, useRef, useState } from "react";
import { FacebookIcon } from "@/components/ui/Icon";
import { chargerFacebook, connecterFacebook } from "@/lib/facebook-sdk";

type Props = {
  /** Jeton d'accès renvoyé par Facebook, vérifié ensuite par l'API. */
  onJeton: (accessToken: string) => void;
  disabled?: boolean;
};

/**
 * Bouton « Continuer avec Facebook ». Le SDK est chargé dès l'affichage pour que le clic
 * ouvre la fenêtre Facebook immédiatement (sinon le navigateur la bloque).
 */
export function BoutonFacebook({ onJeton, disabled }: Props) {
  const sdk = useRef<Awaited<ReturnType<typeof chargerFacebook>> | null>(null);
  const [pret, setPret] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let actif = true;
    chargerFacebook()
      .then((fb) => {
        if (!actif) return;
        sdk.current = fb;
        setPret(true);
      })
      .catch((e: unknown) => actif && setErreur(e instanceof Error ? e.message : "Connexion Facebook indisponible."));
    return () => {
      actif = false;
    };
  }, []);

  async function cliquer() {
    if (!sdk.current) return;
    setErreur(null);
    const jeton = await connecterFacebook(sdk.current);
    if (jeton) onJeton(jeton);
  }

  return (
    <div className="flex flex-col items-stretch gap-1.5">
      <button
        type="button"
        className="sso border-0 bg-[#1877F2] text-white"
        disabled={disabled || !pret}
        onClick={cliquer}
      >
        <FacebookIcon />
        Continuer avec Facebook
      </button>
      {erreur && (
        <p role="alert" className="m-0 text-center text-[13px] text-[#B42318]">
          {erreur}
        </p>
      )}
    </div>
  );
}
