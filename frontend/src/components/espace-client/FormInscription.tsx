"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChampMotDePasse } from "@/components/ui/ChampMotDePasse";
import { Icon } from "@/components/ui/Icon";
import { avecRetour, cheminRetour } from "@/lib/retour";
import { confirmerInscription, inscrire, renvoyerCode, URL_ETIQUETTE } from "@/services/compte-client";
import { BoutonRenvoyer, ChampCode, Erreur, labelCls, lienCls, ShippingMark } from "./ui";

const vide = { nom: "", prenom: "", email: "", societe: "", telephone: "", mot_de_passe: "", confirmation: "" };
type Champs = typeof vide;

const message = (e: unknown) => (e instanceof Error ? e.message : "Une erreur est survenue. Réessayez.");

/**
 * Inscription en 3 étapes : formulaire → code à 8 chiffres reçu par e-mail → compte créé.
 * Le shipping mark est ensuite attribué par l'équipe commerciale (envoyé par e-mail).
 */
export function FormInscription() {
  const router = useRouter();
  const retour = useSearchParams().get("retour");
  const [etape, setEtape] = useState<"formulaire" | "code" | "termine">("formulaire");
  const [champs, setChamps] = useState<Champs>(vide);
  const [code, setCode] = useState("");
  const [envoyeLe, setEnvoyeLe] = useState(0);
  const [shippingMark, setShippingMark] = useState("");
  const [prenom, setPrenom] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const titreRef = useRef<HTMLHeadingElement>(null);

  // À chaque étape, le focus va sur son titre (lecteurs d'écran, clavier).
  useEffect(() => {
    if (etape !== "formulaire") titreRef.current?.focus();
  }, [etape]);

  const maj = (nom: keyof Champs) => (e: { target: { value: string } }) => setChamps((c) => ({ ...c, [nom]: e.target.value }));

  async function envoyerFormulaire(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur(null);
    if (champs.mot_de_passe !== champs.confirmation) {
      setErreur("Les deux mots de passe ne sont pas identiques.");
      return;
    }
    setEnCours(true);
    try {
      const r = await inscrire({
        nom: champs.nom,
        prenom: champs.prenom,
        email: champs.email,
        societe: champs.societe,
        telephone: champs.telephone,
        mot_de_passe: champs.mot_de_passe,
      });
      setChamps((c) => ({ ...c, email: r.email }));
      setEnvoyeLe(Date.now());
      setCode("");
      setEtape("code");
    } catch (err) {
      setErreur(message(err));
    } finally {
      setEnCours(false);
    }
  }

  async function envoyerCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur(null);
    setEnCours(true);
    try {
      const s = await confirmerInscription(champs.email, code);
      setShippingMark(s.utilisateur.shipping_mark ?? "");
      setPrenom(s.utilisateur.prenom ?? "");
      setChamps(vide);
      setEtape("termine");
    } catch (err) {
      setErreur(message(err));
      setCode("");
    } finally {
      setEnCours(false);
    }
  }

  async function renvoyer() {
    setErreur(null);
    try {
      await renvoyerCode(champs.email, "inscription");
      setEnvoyeLe(Date.now());
    } catch (err) {
      setErreur(message(err));
    }
  }

  if (etape === "termine") {
    return (
      <div className="pop flex flex-col items-center gap-5 text-center" role="status">
        <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#E6F7EC] text-[#157F3B]">
          <Icon name="check" size={36} strokeWidth={2.4} />
        </span>
        <h2 ref={titreRef} tabIndex={-1} className="m-0 text-[26px] text-navy outline-none">
          Bienvenue {prenom} !
        </h2>
        {shippingMark ? (
          <>
            <p className="m-0 text-body">Votre compte est créé. Voici votre shipping mark :</p>
            <ShippingMark valeur={shippingMark} />
            <p className="m-0 max-w-[440px] text-sm text-subtle">
              <strong className="text-navy">Inscrivez-le sur chacun de vos cartons</strong>, quelle que soit l’origine
              (Chine, Dubaï, Indonésie, Inde). Vous l’avez aussi reçu par e-mail.
            </p>
          </>
        ) : (
          <>
            <p className="m-0 text-body">Votre compte est créé.</p>
            <p className="m-0 max-w-[460px] text-sm text-subtle">
              <strong className="text-navy">Notre équipe commerciale va vous attribuer votre shipping mark</strong> : vous
              le recevrez par e-mail et il s’affichera dans votre espace client. N’envoyez pas de cartons à notre entrepôt
              avant de l’avoir reçu.
            </p>
          </>
        )}
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          {shippingMark && (
            <a href={URL_ETIQUETTE} className="btn btn-l">
              Étiquette PDF (FR / EN)
            </a>
          )}
          <button type="button" className="btn btn-n" onClick={() => router.push(cheminRetour(retour))}>
            {retour ? "Continuer" : "Accéder à mon espace client"}
            <Icon name="fleche" size={18} />
          </button>
        </div>
      </div>
    );
  }

  if (etape === "code") {
    return (
      <form onSubmit={envoyerCode} className="flex flex-col gap-4">
        <h2 ref={titreRef} tabIndex={-1} className="m-0 text-[24px] text-navy outline-none">
          Vérifiez votre e-mail
        </h2>
        <p className="m-0 text-body">
          Nous avons envoyé un code à 8 chiffres à <strong className="text-navy">{champs.email}</strong>. Il est valable
          10 minutes. Pensez à regarder dans vos courriers indésirables.
        </p>
        <ChampCode id="code-inscription" valeur={code} onChange={setCode} />
        <Erreur>{erreur}</Erreur>
        <button type="submit" className="btn btn-n" disabled={enCours || code.length !== 8}>
          {enCours ? "Vérification…" : "Valider et créer mon compte"}
        </button>
        <p className="m-0 flex flex-wrap justify-between gap-3 text-sm">
          <BoutonRenvoyer envoyeLe={envoyeLe} onRenvoyer={renvoyer} />
          <button
            type="button"
            className={lienCls}
            onClick={() => {
              setErreur(null);
              setEtape("formulaire");
            }}
          >
            Modifier mes informations
          </button>
        </p>
      </form>
    );
  }

  return (
    <form onSubmit={envoyerFormulaire} className="flex flex-col gap-4">
      <h2 className="m-0 text-[24px] text-navy">Créer mon compte client</h2>
      <p className="m-0 text-sm text-subtle">
        Après l’inscription, vous recevez votre <strong className="text-navy">shipping mark</strong> pour marquer vos
        cartons et suivre vos colis.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelCls}>
          Nom
          <input className="field font-normal" name="nom" autoComplete="family-name" required maxLength={60} value={champs.nom} onChange={maj("nom")} />
        </label>
        <label className={labelCls}>
          Prénom
          <input className="field font-normal" name="prenom" autoComplete="given-name" required maxLength={60} value={champs.prenom} onChange={maj("prenom")} />
        </label>
      </div>
      <label className={labelCls}>
        E-mail
        <input className="field font-normal" type="email" name="email" autoComplete="email" placeholder="vous@exemple.com" required maxLength={254} value={champs.email} onChange={maj("email")} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelCls}>
          Nom de la société
          <input className="field font-normal" name="societe" autoComplete="organization" required maxLength={100} value={champs.societe} onChange={maj("societe")} />
        </label>
        <label className={labelCls}>
          Téléphone
          <input className="field font-normal" type="tel" name="telephone" autoComplete="tel" placeholder="+261 34 12 345 67" required maxLength={20} pattern="\+?[\d\s().\-]{8,20}" title="Chiffres uniquement, avec l’indicatif si besoin (ex. +261 34 12 345 67)" value={champs.telephone} onChange={maj("telephone")} />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelCls}>
          Mot de passe
          <ChampMotDePasse className="field font-normal" name="mot_de_passe" autoComplete="new-password" placeholder="8 caractères minimum" required minLength={8} maxLength={128} value={champs.mot_de_passe} onChange={maj("mot_de_passe")} />
        </label>
        <label className={labelCls}>
          Confirmer le mot de passe
          <ChampMotDePasse className="field font-normal" name="confirmation" autoComplete="new-password" required minLength={8} maxLength={128} value={champs.confirmation} onChange={maj("confirmation")} />
        </label>
      </div>
      <Erreur>{erreur}</Erreur>
      <button type="submit" className="btn btn-n mt-1" disabled={enCours}>
        {enCours ? "Envoi du code…" : "Recevoir mon code par e-mail"}
      </button>
      <p className="m-0 text-center text-sm text-muted">
        Déjà inscrit&nbsp;?{" "}
        <Link href={avecRetour("/espace-client/connexion", retour)} className="font-semibold text-navy underline">
          Se connecter
        </Link>
      </p>
    </form>
  );
}
