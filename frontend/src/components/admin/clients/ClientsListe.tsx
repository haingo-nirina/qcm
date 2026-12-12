"use client";

import { usePathname } from "next/navigation";
import { type FormEvent, useDeferredValue, useId, useMemo, useState } from "react";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import {
  ChargementListe,
  EtatErreur,
  EtatVide,
} from "@/components/admin/ui/etats";
import { useConfirmation } from "@/components/admin/ui/ConfirmDialog";
import { Pill } from "@/components/admin/ui/Pill";
import { useToast } from "@/components/admin/ui/Toaster";
import { rubriqueDe } from "@/lib/admin-rubriques";
import { formatDateCourte } from "@/lib/dates";
import { useDonnees } from "@/lib/useDonnees";
import { attribuerShippingMark, getClients, modifierEmailClient, renvoyerInvitation } from "@/services/dossiers";
import type { ClientAdmin } from "@/types";

const nomComplet = (c: ClientAdmin) =>
  [c.prenom, c.nom].filter(Boolean).join(" ");

/** Même mise en forme que l'API : majuscules, sans accents, espaces et ponctuation → un tiret. */
const normaliserMark = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim()
    .replace(/[\s._/–—-]+/g, "-")
    .replace(/^-+|-+$/g, "");

const LONGUEUR_MAX_MARK = 30;

/**
 * Marque proposée selon la règle de l'équipe : NOM-PRÉNOM-QCM (ex. RAKOTO-HERY-QCM, le fils RAKOTO-FIDY-QCM).
 * Si elle est déjà prise : RAKOTO-HERY2-QCM, RAKOTO-HERY3-QCM… Le nom est raccourci si la marque dépasse 30 caractères.
 * Ce n'est qu'une proposition : le commercial la vérifie avant d'enregistrer, et l'API refuse toute marque déjà attribuée.
 */
function proposerMark(c: Pick<ClientAdmin, "nom" | "prenom">, pris: ReadonlySet<string>): string {
  const prenom = normaliserMark(c.prenom ?? "").split("-")[0] ?? "";
  for (let n = 1; ; n++) {
    const suffixe = `${prenom}${n > 1 ? n : ""}`;
    const fin = `${suffixe ? `-${suffixe}` : ""}-QCM`;
    const nom = normaliserMark(c.nom).slice(0, LONGUEUR_MAX_MARK - fin.length).replace(/-+$/, "") || "CLIENT";
    const mark = `${nom}${fin}`;
    if (!pris.has(mark)) return mark;
  }
}

/**
 * Rubrique Clients : les clients de l'espace client (comptes ouverts par le commercial avec un dossier).
 * Le shipping mark est attribué par le commercial, à la création du dossier ou ici (unique, vérifié par l'API).
 */
export function ClientsListe() {
  const pathname = usePathname();
  const { donnees, chargement, erreur } = useDonnees(
    "clients-admin",
    getClients,
  );
  const [recherche, setRecherche] = useState("");
  const q = useDeferredValue(recherche.trim().toLowerCase());
  const [edition, setEdition] = useState<ClientAdmin["id"] | null>(null);
  const [editionEmail, setEditionEmail] = useState<ClientAdmin["id"] | null>(null);
  const enAttenteMdp = donnees?.filter((c) => !c.compte_active).length ?? 0;
  const enAttente = donnees?.filter((c) => !c.shipping_mark).length ?? 0;
  const marksPris = useMemo(
    () => new Set((donnees ?? []).flatMap((c) => (c.shipping_mark ? [c.shipping_mark] : []))),
    [donnees],
  );

  const clients = useMemo(
    () =>
      (donnees ?? []).filter(
        (c) =>
          !q ||
          [
            nomComplet(c),
            c.societe,
            c.email,
            c.telephone_whatsapp,
            c.shipping_mark,
          ].some((v) => v?.toLowerCase().includes(q)),
      ),
    [donnees, q],
  );

  return (
    <>
      <AdminPageHeader
        titre="Clients"
        description={rubriqueDe(pathname)?.description}
      />
      <div className="bo-fade flex flex-col gap-4">
        {erreur ? (
          <EtatErreur erreur={erreur} />
        ) : chargement || !donnees ? (
          <ChargementListe
            lignes={6}
            hauteur="h-12"
            libelle="Chargement des clients…"
          />
        ) : donnees.length === 0 ? (
          <EtatVide icone="☺">
            Aucun client pour l’instant. Le compte d’un client est créé à
            l’ouverture de son premier dossier.
          </EtatVide>
        ) : (
          <>
            <label className="bo-label">
              <span className="sr-only">Rechercher un client</span>
              <input
                className="bo-field"
                type="search"
                placeholder="Nom, société, e-mail, téléphone, shipping mark…"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
              />
            </label>
            <p className="m-0 text-[15px] text-[#2B3A58]" aria-live="polite">
              <strong className="text-[#0A2463]">{clients.length}</strong>{" "}
              client{clients.length > 1 ? "s" : ""}
              {clients.length !== donnees.length && ` sur ${donnees.length}`}
              {enAttente > 0 && (
                <>
                  {" · "}
                  <Pill ton="orange">
                    {enAttente} shipping mark{enAttente > 1 ? "s" : ""} à attribuer
                  </Pill>
                </>
              )}
              {enAttenteMdp > 0 && (
                <>
                  {" · "}
                  <Pill ton="bleu">
                    {enAttenteMdp} invitation{enAttenteMdp > 1 ? "s" : ""} en attente
                  </Pill>
                </>
              )}
            </p>
            {clients.length === 0 ? (
              <EtatVide icone="☺">Aucun client ne correspond.</EtatVide>
            ) : (
              <div
                className="bo-card overflow-x-auto"
                role="region"
                aria-label="Tableau des clients"
                tabIndex={0}
              >
                <table className="bo-tb">
                  <thead>
                    <tr>
                      <th scope="col">Client</th>
                      <th scope="col">Contact</th>
                      <th scope="col">Shipping mark</th>
                      <th scope="col">Création</th>
                      <th scope="col">Dossiers</th>
                      <th scope="col">Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clients.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <div className="font-semibold text-[#0A2463]">
                            {nomComplet(c)}
                          </div>
                          {c.societe && (
                            <div className="text-[13px] text-[#5A6987]">
                              {c.societe}
                            </div>
                          )}
                        </td>
                        <td className="min-w-[220px]">
                          {editionEmail === c.id ? (
                            <SaisieEmail client={c} fermer={() => setEditionEmail(null)} />
                          ) : (
                            <>
                              {c.email ? (
                                <a
                                  className="text-[#1E4FB8] underline"
                                  href={`mailto:${c.email}`}
                                >
                                  {c.email}
                                </a>
                              ) : (
                                <span className="text-[#5A6987]">Pas d’e-mail</span>
                              )}
                              {c.telephone_whatsapp && (
                                <div className="text-[13px] text-[#5A6987]">
                                  {c.telephone_whatsapp}
                                </div>
                              )}
                              {!c.compte_active && (
                                <ActionsInvitation client={c} corriger={() => setEditionEmail(c.id)} />
                              )}
                            </>
                          )}
                        </td>
                        <td className="min-w-[220px]">
                          {edition === c.id ? (
                            <SaisieShippingMark
                              client={c}
                              pris={marksPris}
                              fermer={() => setEdition(null)}
                            />
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              {c.shipping_mark ? (
                                <span className="whitespace-nowrap font-mono text-[13px] font-semibold text-[#0A2463]">
                                  {c.shipping_mark}
                                </span>
                              ) : (
                                <Pill ton="orange">À attribuer</Pill>
                              )}
                              <button
                                type="button"
                                className={`bo-b ${c.shipping_mark ? "bo-b-l" : "bo-b-o"} !min-h-8 !px-2.5 !text-[13px]`}
                                onClick={() => setEdition(c.id)}
                              >
                                {c.shipping_mark ? "Modifier" : "Attribuer"}
                                <span className="sr-only">
                                  {" "}
                                  le shipping mark de {nomComplet(c)}
                                </span>
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap text-[#5A6987]">
                          {formatDateCourte(c.created_at)}
                        </td>
                        <td className="text-center">{c.nombre_dossiers}</td>
                        <td>
                          {c.bloque ? (
                            <Pill ton="rouge">Bloqué</Pill>
                          ) : c.compte_active ? (
                            <Pill ton="vert">Actif</Pill>
                          ) : (
                            <Pill ton="bleu">Invitation envoyée</Pill>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

/** Saisie du shipping mark dans la ligne du client : vérifié et enregistré par l'API, e-mail au client. */
function SaisieShippingMark({
  client,
  pris,
  fermer,
}: {
  client: ClientAdmin;
  /** Marques déjà attribuées (pour la proposition) */
  pris: ReadonlySet<string>;
  fermer: () => void;
}) {
  const id = useId();
  const toast = useToast();
  const confirmer = useConfirmation();
  // Nouvelle attribution : la case est pré-remplie avec la marque proposée (NOM-PRÉNOM-QCM).
  const [proposition] = useState(() => (client.shipping_mark ? null : proposerMark(client, pris)));
  const [valeur, setValeur] = useState(client.shipping_mark ?? proposition ?? "");
  const [notifier, setNotifier] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const mark = normaliserMark(valeur);

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    if (!mark) return setErreur("Indiquez le shipping mark.");
    if (mark === client.shipping_mark) return fermer();
    if (client.shipping_mark) {
      const ok = await confirmer({
        titre: "Changer le shipping mark ?",
        message: `${nomComplet(client)} inscrit peut-être déjà ${client.shipping_mark} sur ses cartons. Le nouveau shipping mark ${mark} le remplacera${client.nombre_dossiers > 0 ? ` ; ses ${client.nombre_dossiers} dossier(s) restent attachés à son compte` : ""}.`,
        confirmer: "Changer",
        danger: true,
      });
      if (!ok) return;
    }
    setEnCours(true);
    setErreur(null);
    try {
      const r = await attribuerShippingMark(client.id, mark, notifier);
      toast.succes(
        `Shipping mark ${r.shipping_mark} attribué à ${nomComplet(client)}${notifier && client.email ? " : e-mail envoyé." : "."}`,
      );
      fermer();
    } catch (err) {
      setErreur(err instanceof Error ? err.message : String(err));
    } finally {
      setEnCours(false);
    }
  }

  return (
    <form onSubmit={enregistrer} className="flex flex-col gap-2" noValidate>
      <label htmlFor={`${id}-mark`} className="sr-only">
        Shipping mark de {nomComplet(client)}
      </label>
      <input
        id={`${id}-mark`}
        className="bo-field font-mono uppercase"
        value={valeur}
        onChange={(e) => setValeur(e.target.value)}
        placeholder="ex. RAKOTO-JEAN-QCM"
        maxLength={60}
        autoFocus
        autoComplete="off"
        spellCheck={false}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={mark && mark !== valeur.trim() ? `${id}-aide` : undefined}
        onKeyDown={(e) => e.key === "Escape" && fermer()}
      />
      {mark && mark !== valeur.trim() && (
        <p id={`${id}-aide`} className="m-0 text-[12px] text-[#5A6987]">
          Enregistré en <strong className="font-mono">{mark}</strong>
        </p>
      )}
      {erreur && (
        <p role="alert" className="m-0 text-[13px] font-semibold text-[#B42318]">
          {erreur}
        </p>
      )}
      {client.email && (
        <label className="flex items-center gap-2 text-[13px] text-[#2B3A58]">
          <input
            type="checkbox"
            checked={notifier}
            onChange={(e) => setNotifier(e.target.checked)}
          />
          Prévenir le client par e-mail
        </label>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          className="bo-b bo-b-n !min-h-8 !px-3 !text-[13px]"
          disabled={enCours || !mark}
        >
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </button>
        <button
          type="button"
          className="bo-b bo-b-l !min-h-8 !px-3 !text-[13px]"
          onClick={fermer}
          disabled={enCours}
        >
          Annuler
        </button>
      </div>
    </form>
  );
}

/**
 * Client qui n'a pas encore créé son mot de passe : renvoyer le lien (perdu ou expiré)
 * ou corriger l'e-mail (faute de frappe à la création du dossier).
 */
function ActionsInvitation({ client, corriger }: { client: ClientAdmin; corriger: () => void }) {
  const toast = useToast();
  const [enCours, setEnCours] = useState(false);

  async function renvoyer() {
    setEnCours(true);
    try {
      await renvoyerInvitation(client.id);
      toast.succes(`Invitation renvoyée à ${client.email} : le nouveau lien remplace l’ancien.`);
    } catch (e) {
      toast.erreur(e);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      <button type="button" className="bo-b bo-b-o !min-h-7 !px-2 !text-[12px]" onClick={renvoyer} disabled={enCours}>
        {enCours ? "Envoi…" : "Renvoyer l’invitation"}
        <span className="sr-only"> à {nomComplet(client)}</span>
      </button>
      <button type="button" className="bo-b bo-b-l !min-h-7 !px-2 !text-[12px]" onClick={corriger} disabled={enCours}>
        Corriger l’e-mail
        <span className="sr-only"> de {nomComplet(client)}</span>
      </button>
    </div>
  );
}

/** Correction de l'e-mail dans la ligne du client : le lien d'invitation part à la nouvelle adresse. */
function SaisieEmail({ client, fermer }: { client: ClientAdmin; fermer: () => void }) {
  const id = useId();
  const toast = useToast();
  const [valeur, setValeur] = useState(client.email ?? "");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const email = valeur.trim().toLowerCase();

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErreur("Indiquez une adresse e-mail valide.");
    if (email === client.email) return fermer();
    setEnCours(true);
    setErreur(null);
    try {
      const r = await modifierEmailClient(client.id, email);
      if (r.invitation === "echec") {
        toast.erreur(`E-mail corrigé (${r.email}), mais l’invitation n’a pas pu être envoyée : utilisez « Renvoyer l’invitation ».`);
      } else {
        toast.succes(`E-mail corrigé : l’invitation est envoyée à ${r.email}.`);
      }
      fermer();
    } catch (err) {
      setErreur(err instanceof Error ? err.message : String(err));
      setEnCours(false);
    }
  }

  return (
    <form onSubmit={enregistrer} className="flex flex-col gap-2" noValidate>
      <label htmlFor={`${id}-email`} className="sr-only">
        E-mail de {nomComplet(client)}
      </label>
      <input
        id={`${id}-email`}
        className="bo-field"
        type="email"
        value={valeur}
        onChange={(e) => setValeur(e.target.value)}
        maxLength={254}
        autoFocus
        autoComplete="off"
        spellCheck={false}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={`${id}-aide`}
        onKeyDown={(e) => e.key === "Escape" && fermer()}
      />
      <p id={`${id}-aide`} className="m-0 text-[12px] text-[#5A6987]">
        L’ancien lien ne fonctionnera plus ; un nouveau lien est envoyé à cette adresse.
      </p>
      {erreur && (
        <p role="alert" className="m-0 text-[13px] font-semibold text-[#B42318]">
          {erreur}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" className="bo-b bo-b-n !min-h-8 !px-3 !text-[13px]" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer et envoyer"}
        </button>
        <button type="button" className="bo-b bo-b-l !min-h-8 !px-3 !text-[13px]" onClick={fermer} disabled={enCours}>
          Annuler
        </button>
      </div>
    </form>
  );
}
