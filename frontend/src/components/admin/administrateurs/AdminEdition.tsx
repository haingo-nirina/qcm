"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChampMotDePasse } from "@/components/ui/ChampMotDePasse";
import { useToast } from "@/components/admin/ui/Toaster";
import {
  LONGUEUR_MIN_MOT_DE_PASSE,
  modifierInfosAdministrateur,
  reinitialiserMotDePasseAdministrateur,
} from "@/services/administrateurs";
import type { Administrateur } from "@/types";

type Erreurs = Partial<Record<"nom" | "email" | "mdp", string>>;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Modification d'un compte de l'équipe : nom, e-mail et, pour un autre compte,
 * nouveau mot de passe provisoire (laisser vide pour garder l'actuel).
 * Le rôle, les pays et l'activation restent modifiables directement dans le tableau.
 */
export function AdminEdition({ compte, estMoi, onFermer }: { compte: Administrateur; estMoi: boolean; onFermer: () => void }) {
  const toast = useToast();
  const [nom, setNom] = useState(compte.nom);
  const [email, setEmail] = useState(compte.email);
  const [mdp, setMdp] = useState("");
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [envoi, setEnvoi] = useState(false);
  const nomRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const mdpRef = useRef<HTMLInputElement>(null);
  const titreRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    titreRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    nomRef.current?.focus({ preventScroll: true });
  }, []);

  const infosChangees = nom.trim() !== compte.nom || email.trim().toLowerCase() !== compte.email;

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    const e: Erreurs = {};
    if (nom.trim().length < 2) e.nom = "Le nom est obligatoire.";
    if (!EMAIL.test(email.trim())) e.email = "Saisissez une adresse e-mail valide.";
    if (mdp && mdp.length < LONGUEUR_MIN_MOT_DE_PASSE) e.mdp = `${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum.`;
    setErreurs(e);
    const premier = (["nom", "email", "mdp"] as const).find((k) => e[k]);
    if (premier) return { nom: nomRef, email: emailRef, mdp: mdpRef }[premier].current?.focus();
    if (!infosChangees && !mdp) return onFermer();

    setEnvoi(true);
    try {
      if (infosChangees) await modifierInfosAdministrateur(compte.id, nom, email);
      if (mdp) await reinitialiserMotDePasseAdministrateur(compte.id, mdp);
      toast.succes(
        mdp
          ? `Compte de ${nom.trim()} modifié. Transmettez-lui son nouveau mot de passe provisoire.`
          : `Compte de ${nom.trim()} modifié.`,
      );
      onFermer();
    } catch (err) {
      toast.erreur(err);
    } finally {
      setEnvoi(false);
    }
  }

  const champ = (cle: keyof Erreurs) => ({
    "aria-invalid": erreurs[cle] ? true : undefined,
    "aria-describedby": erreurs[cle] ? `adm-ed-${cle}-err` : cle === "mdp" ? "adm-ed-mdp-aide" : undefined,
  });
  const erreur = (cle: keyof Erreurs) =>
    erreurs[cle] && (
      <span id={`adm-ed-${cle}-err`} role="alert" className="bo-erreur">
        {erreurs[cle]}
      </span>
    );
  const effacer = (cle: keyof Erreurs) => erreurs[cle] && setErreurs((x) => ({ ...x, [cle]: undefined }));

  return (
    <form onSubmit={onSubmit} noValidate className="bo-card bo-fade flex flex-col gap-3.5 p-5 sm:p-6" aria-labelledby="titre-form-adm-ed">
      <h2 id="titre-form-adm-ed" ref={titreRef} className="m-0 text-lg text-[#0A2463]">
        Modifier le compte de {compte.nom}
      </h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5">
        <label className="bo-label">
          <span>
            Nom <span aria-hidden="true" className="text-[#B42318]">*</span>
          </span>
          <input className="bo-field" type="text" autoComplete="off" maxLength={120} ref={nomRef} value={nom} {...champ("nom")} onChange={(e) => (setNom(e.target.value), effacer("nom"))} />
          {erreur("nom")}
        </label>
        <label className="bo-label">
          <span>
            E-mail de connexion <span aria-hidden="true" className="text-[#B42318]">*</span>
          </span>
          <input className="bo-field" type="email" autoComplete="off" ref={emailRef} value={email} {...champ("email")} onChange={(e) => (setEmail(e.target.value), effacer("email"))} />
          {erreur("email")}
        </label>
        {!estMoi && (
          <label className="bo-label">
            Nouveau mot de passe provisoire
            <ChampMotDePasse
              className="bo-field"
              autoComplete="new-password"
              minLength={LONGUEUR_MIN_MOT_DE_PASSE}
              maxLength={256}
              ref={mdpRef}
              value={mdp}
              {...champ("mdp")}
              onChange={(e) => (setMdp(e.target.value), effacer("mdp"))}
            />
            {erreur("mdp") || (
              <span id="adm-ed-mdp-aide" className="text-xs font-normal text-[#5A6987]">
                Laissez vide pour ne pas le changer. Sinon, la personne est déconnectée partout.
              </span>
            )}
          </label>
        )}
      </div>
      {estMoi && <p className="m-0 text-xs text-[#5A6987]">Votre propre mot de passe se change depuis « Mon profil ».</p>}
      <div className="flex flex-wrap justify-end gap-2.5">
        <button type="button" className="bo-b bo-b-l" onClick={onFermer} disabled={envoi}>
          Annuler
        </button>
        <button type="submit" className="bo-b bo-b-n" disabled={envoi}>
          {envoi ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
