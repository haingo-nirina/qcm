"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChampMotDePasse } from "@/components/ui/ChampMotDePasse";
import { motDePasseOublie, reinitialiserMotDePasse, renvoyerCode } from "@/services/compte-client";
import { BoutonRenvoyer, ChampCode, Erreur, labelCls, lienCls } from "./ui";

const message = (e: unknown) => (e instanceof Error ? e.message : "Une erreur est survenue. Réessayez.");

/** Mot de passe oublié : e-mail → code à 8 chiffres + nouveau mot de passe → connecté. */
export function FormMotDePasseOublie() {
  const router = useRouter();
  const [etape, setEtape] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [envoyeLe, setEnvoyeLe] = useState(0);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const titreRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (etape === "code") titreRef.current?.focus();
  }, [etape]);

  async function demanderCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur(null);
    setEnCours(true);
    try {
      await motDePasseOublie(email);
      setEnvoyeLe(Date.now());
      setEtape("code");
    } catch (err) {
      setErreur(message(err));
    } finally {
      setEnCours(false);
    }
  }

  async function changer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur(null);
    if (motDePasse !== confirmation) {
      setErreur("Les deux mots de passe ne sont pas identiques.");
      return;
    }
    setEnCours(true);
    try {
      await reinitialiserMotDePasse(email, code, motDePasse);
      router.push("/espace-client");
    } catch (err) {
      setErreur(message(err));
      setEnCours(false);
    }
  }

  async function renvoyer() {
    setErreur(null);
    try {
      await renvoyerCode(email, "mot_de_passe");
      setEnvoyeLe(Date.now());
    } catch (err) {
      setErreur(message(err));
    }
  }

  if (etape === "code") {
    return (
      <form onSubmit={changer} className="flex flex-col gap-4">
        <h2 ref={titreRef} tabIndex={-1} className="m-0 text-[24px] text-navy outline-none">
          Choisissez un nouveau mot de passe
        </h2>
        <p className="m-0 text-body">
          Si un compte existe pour <strong className="text-navy">{email}</strong>, un code à 8 chiffres vient d’y être
          envoyé. Il est valable 10 minutes.
        </p>
        <ChampCode id="code-mdp" valeur={code} onChange={setCode} />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>
            Nouveau mot de passe
            <ChampMotDePasse className="field font-normal" autoComplete="new-password" placeholder="8 caractères minimum" required minLength={8} maxLength={128} value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
          </label>
          <label className={labelCls}>
            Confirmer
            <ChampMotDePasse className="field font-normal" autoComplete="new-password" required minLength={8} maxLength={128} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
          </label>
        </div>
        <Erreur>{erreur}</Erreur>
        <button type="submit" className="btn btn-n" disabled={enCours || code.length !== 8}>
          {enCours ? "Enregistrement…" : "Changer mon mot de passe"}
        </button>
        <p className="m-0 flex flex-wrap justify-between gap-3 text-sm">
          <BoutonRenvoyer envoyeLe={envoyeLe} onRenvoyer={renvoyer} />
          <button type="button" className={lienCls} onClick={() => setEtape("email")}>
            Changer d’adresse e-mail
          </button>
        </p>
      </form>
    );
  }

  return (
    <form onSubmit={demanderCode} className="flex flex-col gap-4">
      <h2 className="m-0 text-[24px] text-navy">Mot de passe oublié</h2>
      <p className="m-0 text-sm text-subtle">Indiquez l’e-mail de votre compte : nous vous envoyons un code pour choisir un nouveau mot de passe.</p>
      <label className={labelCls}>
        E-mail
        <input className="field font-normal" type="email" autoComplete="email" placeholder="vous@exemple.com" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <Erreur>{erreur}</Erreur>
      <button type="submit" className="btn btn-n" disabled={enCours}>
        {enCours ? "Envoi…" : "Recevoir un code"}
      </button>
      <p className="m-0 text-center text-sm">
        <Link href="/espace-client/connexion" className="text-navy underline">
          Retour à la connexion
        </Link>
      </p>
    </form>
  );
}
