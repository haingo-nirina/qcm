"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ChampMotDePasse } from "@/components/ui/ChampMotDePasse";
import { activerCompte } from "@/services/compte-client";
import { Erreur, labelCls } from "./ui";

/**
 * Lien de l'e-mail d'invitation (compte ouvert par le commercial avec le dossier) :
 * le client choisit son mot de passe, puis il est connecté à son espace client.
 */
export function FormActivation() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const jeton = params.get("jeton") ?? "";
  const [motDePasse, setMotDePasse] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  if (!email || !jeton) {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="m-0 text-[24px] text-navy">Lien incomplet</h2>
        <p className="m-0 text-body">
          Ouvrez à nouveau le lien depuis l’e-mail reçu, ou utilisez « Mot de passe oublié » pour recevoir un code.
        </p>
        <Link href="/espace-client/mot-de-passe-oublie" className="btn btn-n text-center">
          Mot de passe oublié
        </Link>
      </div>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur(null);
    if (motDePasse !== confirmation) {
      setErreur("Les deux mots de passe ne sont pas identiques.");
      return;
    }
    setEnCours(true);
    try {
      await activerCompte(email, jeton, motDePasse);
      router.push("/espace-client");
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Une erreur est survenue. Réessayez.");
      setEnCours(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h2 className="m-0 text-[24px] text-navy">Créez votre mot de passe</h2>
      <p className="m-0 text-body">
        Votre compte a été initié avec l’adresse <strong className="text-navy">{email}</strong>. Choisissez votre mot de passe
        pour terminer la configuration et suivre vos dossiers.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelCls}>
          Mot de passe
          <ChampMotDePasse className="field font-normal" autoComplete="new-password" placeholder="8 caractères minimum" required minLength={8} maxLength={128} autoFocus value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
        </label>
        <label className={labelCls}>
          Confirmer
          <ChampMotDePasse className="field font-normal" autoComplete="new-password" required minLength={8} maxLength={128} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
        </label>
      </div>
      {/* Champ caché : le gestionnaire de mots de passe enregistre l'identifiant avec le mot de passe */}
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      <Erreur>{erreur}</Erreur>
      {erreur?.includes("Mot de passe oublié") && (
        <Link href="/espace-client/mot-de-passe-oublie" className="text-center text-sm text-navy underline">
          Recevoir un code par e-mail
        </Link>
      )}
      <button type="submit" className="btn btn-n" disabled={enCours}>
        {enCours ? "Enregistrement…" : "Créer mon mot de passe"}
      </button>
    </form>
  );
}
