"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useToast } from "@/components/admin/ui/Toaster";
import { libellesStatutDossier } from "@/lib/libelles";
import { creerDossier, getClientParEmail, type DossierCree } from "@/services/dossiers";
import type { ClientAdmin, Id } from "@/types";

type Erreurs = Partial<Record<"email" | "nom", string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const nomComplet = (c: Pick<ClientAdmin, "prenom" | "nom">) => [c.prenom, c.nom].filter(Boolean).join(" ");
const vide = (v: string) => v.trim() || null;

/** Message de fin : le client existant est prévenu comme d'habitude, le client sans mot de passe reçoit son lien d'invitation. */
function bilan(d: DossierCree, notifier: boolean): { type: "succes" | "erreur"; message: string } {
  const qui = d.utilisateur.shipping_mark ?? d.utilisateur.email ?? nomComplet(d.utilisateur);
  const debut = `Dossier ${d.numero} ouvert pour ${qui} (« ${libellesStatutDossier[d.statut]} »)`;
  if (d.invitation === "envoyee") return { type: "succes", message: `${debut} : le client a reçu le lien pour créer son mot de passe.` };
  if (d.invitation === "echec") {
    return {
      type: "erreur",
      message: `${debut}, mais l’e-mail d’invitation n’a pas pu être envoyé. Le client peut utiliser « Mot de passe oublié » avec ${d.utilisateur.email}.`,
    };
  }
  return { type: "succes", message: `${debut}${notifier && d.utilisateur.email ? " : le client est prévenu par e-mail" : ""}.` };
}

/**
 * « Nouveau dossier » (commercial) : e-mail du client et n° de dossier → statut « Dossier créé ». La demande client
 * (destination, contenu, groupage / conteneur plein, CBM) se saisit ensuite sur la fiche qui s'ouvre.
 * E-mail inconnu : le commercial saisit le nom du client ; son compte est créé avec le dossier (même transaction côté API)
 * et il reçoit le lien pour créer son mot de passe.
 */
export function CreationDossier({ onFermer, onCree }: { onFermer: () => void; onCree: (id: Id) => void }) {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [client, setClient] = useState<ClientAdmin | null>(null);
  const [recherche, setRecherche] = useState<"idle" | "en_cours" | "trouve" | "nouveau">("idle");
  const [nouveau, setNouveau] = useState({ nom: "", prenom: "", societe: "", telephone: "", shipping_mark: "" });
  const [numero, setNumero] = useState("");
  const [notifier, setNotifier] = useState(true);
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [envoi, setEnvoi] = useState(false);
  const titreRef = useRef<HTMLHeadingElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const nomRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titreRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    emailRef.current?.focus({ preventScroll: true });
  }, []);

  /** Client existant (rattachement) ou nouveau client (fiche à compléter). */
  async function chercherClient(): Promise<typeof recherche> {
    const saisie = email.trim().toLowerCase();
    if (!EMAIL.test(saisie)) return "idle";
    setRecherche("en_cours");
    try {
      const trouve = await getClientParEmail(saisie);
      const r = trouve ? "trouve" : "nouveau";
      setClient(trouve);
      setRecherche(r);
      setErreurs((e) => ({ ...e, email: undefined }));
      return r;
    } catch (e) {
      toast.erreur(e);
      setRecherche("idle");
      return "idle";
    }
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    const e: Erreurs = {};
    let etat = recherche;
    if (!EMAIL.test(email.trim())) e.email = "Indiquez l’e-mail du client.";
    else if (etat === "idle") etat = await chercherClient();
    if (!e.email && etat === "idle") e.email = "Vérifiez l’e-mail du client.";
    if (etat === "nouveau" && !nouveau.nom.trim()) e.nom = "Nouveau client : indiquez son nom.";
    setErreurs(e);
    if (e.email) return emailRef.current?.focus();
    if (e.nom) return nomRef.current?.focus();
    setEnvoi(true);
    try {
      const d = await creerDossier({
        email: email.trim().toLowerCase(),
        nom: vide(nouveau.nom),
        prenom: vide(nouveau.prenom),
        societe: vide(nouveau.societe),
        telephone: vide(nouveau.telephone),
        shipping_mark: vide(nouveau.shipping_mark),
        numero: numero.trim() || null,
        notifier,
      });
      const b = bilan(d, notifier);
      toast[b.type](b.message);
      onCree(d.id);
    } catch (err) {
      toast.erreur(err);
      setEnvoi(false);
    }
  }

  const champNouveau = (cle: keyof typeof nouveau) => ({
    value: nouveau[cle],
    onChange: (ev: { target: { value: string } }) => setNouveau((n) => ({ ...n, [cle]: ev.target.value })),
  });

  const erreurDe = (cle: keyof Erreurs) =>
    erreurs[cle] && (
      <span id={`dossier-${cle}-err`} role="alert" className="bo-erreur">
        {erreurs[cle]}
      </span>
    );

  return (
    <form onSubmit={onSubmit} noValidate className="bo-card bo-fade flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="titre-creation-dossier">
      <div>
        <h2 id="titre-creation-dossier" ref={titreRef} className="m-0 text-lg text-[#0A2463]">
          Nouveau dossier
        </h2>
        <p className="m-0 mt-1 text-sm text-[#5A6987]">
          Statut « {libellesStatutDossier.creation_dossier} ». La fiche s’ouvre ensuite pour saisir la demande du client (destination, contenu,
          groupage / conteneur plein, CBM).
        </p>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] items-start gap-3.5">
        <label className="bo-label">
          <span>
            E-mail du client <span aria-hidden="true" className="text-[#B42318]">*</span>
          </span>
          <span className="flex gap-2">
            <input
              ref={emailRef}
              className="bo-field"
              type="email"
              autoComplete="off"
              placeholder="client@exemple.mg"
              maxLength={254}
              value={email}
              aria-invalid={erreurs.email ? true : undefined}
              aria-describedby={erreurs.email ? "dossier-email-err" : "dossier-client"}
              onChange={(e) => {
                setEmail(e.target.value);
                setClient(null);
                setRecherche("idle");
              }}
              onBlur={() => void chercherClient()}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void chercherClient();
                }
              }}
            />
            <button type="button" className="bo-b bo-b-l shrink-0" onClick={() => void chercherClient()} disabled={recherche === "en_cours"}>
              Vérifier
            </button>
          </span>
          <span id="dossier-client" aria-live="polite" className="text-[13px] font-normal">
            {recherche === "en_cours" && <span className="text-[#5A6987]">Recherche…</span>}
            {client && (
              <span className="text-[#157F3B]">
                ✓ {nomComplet(client)}
                {client.societe && <> · {client.societe}</>}
                {client.shipping_mark && <> · {client.shipping_mark}</>}
                {!client.compte_active && <span className="text-[#5A6987]"> · mot de passe pas encore créé : le lien lui sera renvoyé</span>}
              </span>
            )}
            {recherche === "nouveau" && <span className="text-[#1458C4]">Nouveau client : complétez sa fiche ci-dessous.</span>}
          </span>
          {erreurDe("email")}
        </label>
        <label className="bo-label">
          N° dossier
          <input className="bo-field" maxLength={40} placeholder="Vide : généré (QCM-26-0012)" value={numero} onChange={(e) => setNumero(e.target.value)} />
        </label>
      </div>

      {recherche === "nouveau" && (
        <fieldset className="m-0 flex flex-col gap-2.5 rounded-xl border border-[#D5DCEA] bg-[#F7F9FD] p-4">
          <legend className="px-1 text-[13px] font-bold text-[#0A2463]">Nouveau client</legend>
          <p className="m-0 text-[13px] text-[#5A6987]">
            Son compte est créé avec le dossier. Il reçoit un e-mail à <strong>{email.trim().toLowerCase()}</strong> pour terminer la
            configuration en créant son mot de passe.
          </p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] items-start gap-3">
            <label className="bo-label">
              <span>
                Nom <span aria-hidden="true" className="text-[#B42318]">*</span>
              </span>
              <input
                ref={nomRef}
                className="bo-field"
                maxLength={60}
                aria-invalid={erreurs.nom ? true : undefined}
                aria-describedby={erreurs.nom ? "dossier-nom-err" : undefined}
                {...champNouveau("nom")}
              />
              {erreurDe("nom")}
            </label>
            <label className="bo-label">
              Prénom
              <input className="bo-field" maxLength={60} {...champNouveau("prenom")} />
            </label>
            <label className="bo-label">
              Société du client
              <input className="bo-field" maxLength={100} placeholder="Facultatif : nom de son entreprise" {...champNouveau("societe")} />
            </label>
            <label className="bo-label">
              Téléphone
              <input className="bo-field" type="tel" maxLength={20} placeholder="+261 34 12 345 67" {...champNouveau("telephone")} />
            </label>
            <label className="bo-label">
              Shipping mark
              <input className="bo-field uppercase" maxLength={60} placeholder="Facultatif : RAKOTO-HERY-QCM" {...champNouveau("shipping_mark")} />
            </label>
          </div>
        </fieldset>
      )}

      <label className="bo-check">
        <input type="checkbox" checked={notifier} onChange={(e) => setNotifier(e.target.checked)} /> Prévenir le client par e-mail
      </label>

      <div className="flex flex-wrap justify-end gap-2.5">
        <button type="button" className="bo-b bo-b-l" onClick={onFermer}>
          Annuler
        </button>
        <button type="submit" className="bo-b bo-b-n" disabled={envoi}>
          {envoi ? "Enregistrement…" : "Ouvrir le dossier"}
        </button>
      </div>
    </form>
  );
}
