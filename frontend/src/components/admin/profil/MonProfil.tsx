"use client";

import { usePathname } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { useAdminSession } from "@/components/admin/layout/AdminSession";
import { useToast } from "@/components/admin/ui/Toaster";
import { ChampMotDePasse } from "@/components/ui/ChampMotDePasse";
import { rubriqueDe } from "@/lib/admin-rubriques";
import { libellesRole } from "@/lib/libelles";
import { LONGUEUR_MIN_MOT_DE_PASSE } from "@/services/administrateurs";
import { changerMonMotDePasse, modifierMonNom } from "@/services/profil";

/** Rubrique « Mon profil » (tous les rôles) : son nom et son mot de passe. */
export function MonProfil() {
  const pathname = usePathname();
  return (
    <>
      <AdminPageHeader titre="Mon profil" description={rubriqueDe(pathname)?.description} />
      <div className="bo-fade grid items-start gap-4 lg:grid-cols-2">
        <FormNom />
        <FormMotDePasse />
      </div>
    </>
  );
}

function Erreur({ id, children }: { id: string; children?: ReactNode }) {
  return children ? (
    <span id={id} role="alert" className="bo-erreur">
      {children}
    </span>
  ) : null;
}

function FormNom() {
  const { admin } = useAdminSession();
  const toast = useToast();
  const [nom, setNom] = useState(admin.nom);
  const [erreur, setErreur] = useState<string>();
  const [envoi, setEnvoi] = useState(false);
  const nomRef = useRef<HTMLInputElement>(null);
  const inchange = nom.trim() === admin.nom;

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (nom.trim().length < 2) {
      setErreur("Le nom est obligatoire.");
      return nomRef.current?.focus();
    }
    setEnvoi(true);
    try {
      const a = await modifierMonNom(nom);
      setNom(a.nom);
      toast.succes("Votre nom a été modifié.");
    } catch (e) {
      toast.erreur(e);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="bo-card flex flex-col gap-3.5 p-5 sm:p-6" aria-labelledby="titre-profil-infos">
      <h2 id="titre-profil-infos" className="m-0 text-lg text-[#0A2463]">
        Mes informations
      </h2>
      <label className="bo-label">
        <span>
          Nom <span aria-hidden="true" className="text-[#B42318]">*</span>
        </span>
        <input
          ref={nomRef}
          className="bo-field"
          type="text"
          autoComplete="name"
          maxLength={120}
          value={nom}
          aria-invalid={erreur ? true : undefined}
          aria-describedby={erreur ? "profil-nom-err" : undefined}
          onChange={(e) => (setNom(e.target.value), setErreur(undefined))}
        />
        <Erreur id="profil-nom-err">{erreur}</Erreur>
      </label>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="font-semibold text-[#0A2463]">E-mail</dt>
        <dd className="m-0 break-all text-[#2B3A58]">{admin.email}</dd>
        <dt className="font-semibold text-[#0A2463]">Rôle</dt>
        <dd className="m-0 text-[#2B3A58]">{libellesRole[admin.role]}</dd>
      </dl>
      <p className="m-0 text-xs text-[#5A6987]">L’e-mail de connexion et le rôle sont modifiés par un administrateur.</p>
      <div className="flex justify-end">
        <button type="submit" className="bo-b bo-b-n" disabled={envoi || inchange}>
          {envoi ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}

type ErreursMdp = Partial<Record<"actuel" | "nouveau" | "confirmation", string>>;

function FormMotDePasse() {
  const { admin } = useAdminSession();
  const toast = useToast();
  const [actuel, setActuel] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [erreurs, setErreurs] = useState<ErreursMdp>({});
  const [envoi, setEnvoi] = useState(false);
  const actuelRef = useRef<HTMLInputElement>(null);
  const nouveauRef = useRef<HTMLInputElement>(null);
  const confirmationRef = useRef<HTMLInputElement>(null);

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    const e: ErreursMdp = {};
    if (!actuel) e.actuel = "Indiquez votre mot de passe actuel.";
    if (nouveau.length < LONGUEUR_MIN_MOT_DE_PASSE) e.nouveau = `${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum.`;
    else if (nouveau === actuel) e.nouveau = "Choisissez un mot de passe différent de l’actuel.";
    if (confirmation !== nouveau) e.confirmation = "Les deux mots de passe ne sont pas identiques.";
    setErreurs(e);
    const premier = (["actuel", "nouveau", "confirmation"] as const).find((k) => e[k]);
    if (premier) return { actuel: actuelRef, nouveau: nouveauRef, confirmation: confirmationRef }[premier].current?.focus();

    setEnvoi(true);
    try {
      await changerMonMotDePasse(actuel, nouveau);
      setActuel("");
      setNouveau("");
      setConfirmation("");
      toast.succes("Mot de passe modifié. Vos autres appareils ont été déconnectés.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message === "Le mot de passe actuel est incorrect.") {
        setErreurs({ actuel: message });
        actuelRef.current?.focus();
      } else {
        toast.erreur(err);
      }
    } finally {
      setEnvoi(false);
    }
  }

  const champ = (cle: keyof ErreursMdp) => ({
    className: "bo-field",
    "aria-invalid": erreurs[cle] ? true : undefined,
    "aria-describedby": erreurs[cle] ? `profil-${cle}-err` : undefined,
  });
  const effacer = (cle: keyof ErreursMdp) => erreurs[cle] && setErreurs((x) => ({ ...x, [cle]: undefined }));

  return (
    <form onSubmit={onSubmit} noValidate className="bo-card flex flex-col gap-3.5 p-5 sm:p-6" aria-labelledby="titre-profil-mdp">
      <h2 id="titre-profil-mdp" className="m-0 text-lg text-[#0A2463]">
        Changer mon mot de passe
      </h2>
      {/* Aide aux gestionnaires de mots de passe : le compte concerné */}
      <input type="hidden" autoComplete="username" value={admin.email} readOnly />
      <label className="bo-label">
        Mot de passe actuel
        <ChampMotDePasse ref={actuelRef} {...champ("actuel")} autoComplete="current-password" maxLength={256} value={actuel} onChange={(e) => (setActuel(e.target.value), effacer("actuel"))} />
        <Erreur id="profil-actuel-err">{erreurs.actuel}</Erreur>
      </label>
      <label className="bo-label">
        Nouveau mot de passe
        <ChampMotDePasse
          ref={nouveauRef}
          {...champ("nouveau")}
          autoComplete="new-password"
          minLength={LONGUEUR_MIN_MOT_DE_PASSE}
          maxLength={256}
          value={nouveau}
          onChange={(e) => (setNouveau(e.target.value), effacer("nouveau"))}
        />
        {erreurs.nouveau ? (
          <Erreur id="profil-nouveau-err">{erreurs.nouveau}</Erreur>
        ) : (
          <span className="text-xs font-normal text-[#5A6987]">{LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum.</span>
        )}
      </label>
      <label className="bo-label">
        Confirmer le nouveau mot de passe
        <ChampMotDePasse ref={confirmationRef} {...champ("confirmation")} autoComplete="new-password" maxLength={256} value={confirmation} onChange={(e) => (setConfirmation(e.target.value), effacer("confirmation"))} />
        <Erreur id="profil-confirmation-err">{erreurs.confirmation}</Erreur>
      </label>
      <div className="flex justify-end">
        <button type="submit" className="bo-b bo-b-n" disabled={envoi}>
          {envoi ? "Modification…" : "Changer le mot de passe"}
        </button>
      </div>
    </form>
  );
}
