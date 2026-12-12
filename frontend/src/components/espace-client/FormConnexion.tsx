"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ChampMotDePasse } from "@/components/ui/ChampMotDePasse";
import { cheminRetour } from "@/lib/retour";
import { connexionClient } from "@/services/compte-client";
import { Erreur, labelCls } from "./ui";

export function FormConnexion() {
  const router = useRouter();
  const retour = useSearchParams().get("retour");
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur(null);
    setEnCours(true);
    try {
      await connexionClient(email, motDePasse);
      router.push(cheminRetour(retour));
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "La connexion a échoué. Réessayez.");
      setEnCours(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h2 className="m-0 text-[24px] text-navy">Se connecter</h2>
      <label className={labelCls}>
        E-mail
        <input className="field font-normal" type="email" name="email" autoComplete="email" placeholder="vous@exemple.com" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className={labelCls}>
        Mot de passe
        <ChampMotDePasse className="field font-normal" name="mot_de_passe" autoComplete="current-password" required maxLength={128} value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
      </label>
      <p className="-mt-1 m-0 text-right text-sm">
        <Link href="/espace-client/mot-de-passe-oublie" className="text-navy underline">
          Mot de passe oublié&nbsp;?
        </Link>
      </p>
      <Erreur>{erreur}</Erreur>
      <button type="submit" className="btn btn-n" disabled={enCours}>
        {enCours ? "Connexion…" : "Se connecter"}
      </button>
      <div className="mt-2 flex flex-col items-center gap-3 border-t border-line pt-5 text-center">
        <p className="m-0 text-sm text-muted">
          Nouveau client&nbsp;? Votre espace client est créé par notre équipe commerciale à l’ouverture de votre premier
          dossier : vous recevez alors un e-mail pour créer votre mot de passe.
        </p>
        <Link href="/contact" className="btn btn-l w-full">
          Contacter notre équipe
        </Link>
      </div>
    </form>
  );
}
