"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useRef, useState } from "react";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { useAdminSession } from "@/components/admin/layout/AdminSession";
import { useConfirmation } from "@/components/admin/ui/ConfirmDialog";
import { ChargementListe, EtatErreur, EtatVide } from "@/components/admin/ui/etats";
import { Pill, type TonPill } from "@/components/admin/ui/Pill";
import { useToast } from "@/components/admin/ui/Toaster";
import { rubriqueDe } from "@/lib/admin-rubriques";
import { formatDateCourte } from "@/lib/dates";
import { libellesModeExpedition, libellesStatutDossier, ordreStatutsDossier, rolesSection, sectionDuStatut, sectionOuverte, sectionTerminee } from "@/lib/libelles";
import { useDonnees } from "@/lib/useDonnees";
import { getDossiersAdmin, supprimerDossier } from "@/services/dossiers";
import { getPays } from "@/services/departs";
import type { DossierAdmin, Id, ModeExpedition, SectionDossier, StatutDossier } from "@/types";
import { Avancement } from "./Avancement";
import { CreationDossier } from "./CreationDossier";
import { DossierFiche } from "./DossierFiche";

const tonSection: Record<SectionDossier, TonPill> = { commercial: "bleu", partenaire: "orange", importation: "bleu" };
const tonStatut = (s: StatutDossier): TonPill => (s === "livre" ? "gris" : s === "en_entrepot" ? "vert" : tonSection[sectionDuStatut[s]]);

/** Grande étape remplie par un rôle « dossiers » (null pour l'administrateur). */
const sectionDuRole = (role: string): SectionDossier | null =>
  role === "commercial" || role === "partenaire" || role === "importation" ? role : null;

/**
 * Rubrique Dossiers : chaque partie prenante remplit sa grande étape, le statut avance tout seul
 * et le client est prévenu par e-mail. Fiche ouverte dans l'URL : ?dossier=nouveau ou ?dossier=12.
 */
export function DossiersGestion() {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const confirmer = useConfirmation();
  const { admin } = useAdminSession();
  const ouvert = useSearchParams().get("dossier");
  const maSection = sectionDuRole(admin.role);
  const peutCreer = rolesSection.commercial.includes(admin.role);
  const [recherche, setRecherche] = useState("");
  const [statut, setStatut] = useState<StatutDossier | "">("");
  // Filtre de colonne Destination : appliqué sur la liste chargée, sans rechargement
  const [paysId, setPaysId] = useState<Id | "">("");
  // Filtre Groupage / Conteneur plein (FCL), appliqué lui aussi sur la liste chargée
  const [mode, setMode] = useState<ModeExpedition | "">("");
  // Commercial, partenaire, importation : par défaut, seulement les dossiers qui attendent leur saisie
  const [aCompleter, setACompleter] = useState(maSection !== null);
  const [enCours, setEnCours] = useState<Id | null>(null);
  const boutonRef = useRef<HTMLButtonElement>(null);

  const q = useDeferredValue(recherche.trim());
  const pays = useDonnees("pays", getPays);
  // Partenaire : le filtre ne propose que ses pays (l'API ne renvoie que leurs dossiers)
  const mesPays = admin.role === "partenaire" ? pays.donnees?.filter((p) => admin.pays_ids.includes(p.id)) : pays.donnees;
  const { donnees: dossiers, chargement, erreur } = useDonnees(`dossiers-admin:${q}:${statut}`, () =>
    getDossiersAdmin({ recherche: q, statut: statut || undefined }),
  );

  const attendMoi = (d: DossierAdmin) => maSection !== null && sectionOuverte(maSection, d.statut) && !sectionTerminee(maSection, d.statut);
  const filtreColonne = paysId !== "" || mode !== "";
  const visibles = dossiers?.filter(
    (d) =>
      (!aCompleter || attendMoi(d)) &&
      (paysId === "" || d.pays?.id === paysId) &&
      (mode === "" || d.mode_expedition === mode),
  );
  const enFiche = ouvert && ouvert !== "nouveau" ? dossiers?.find((d) => String(d.id) === ouvert) : undefined;

  function ouvrir(v: string | null) {
    router.replace(v ? `${pathname}?dossier=${v}` : pathname, { scroll: false });
  }
  function fermer() {
    ouvrir(null);
    requestAnimationFrame(() => boutonRef.current?.focus());
  }

  async function supprimer(d: DossierAdmin) {
    const ok = await confirmer({
      titre: `Supprimer le dossier ${d.numero} ?`,
      message: `Le dossier de ${d.utilisateur.shipping_mark ?? d.utilisateur.email} (${[d.pays?.nom, d.contenu].filter(Boolean).join(", ") || "demande à saisir"}) disparaîtra aussi de son espace client. Cette action est définitive.`,
      confirmer: "Supprimer",
      danger: true,
    });
    if (!ok) return;
    setEnCours(d.id);
    try {
      await supprimerDossier(d.id);
      toast.succes("Dossier supprimé.");
      if (ouvert === String(d.id)) ouvrir(null);
    } catch (e) {
      toast.erreur(e);
    } finally {
      setEnCours(null);
    }
  }

  return (
    <>
      <AdminPageHeader titre="Dossiers clients" description={rubriqueDe(pathname)?.description} />
      <div className="bo-fade flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="bo-label min-w-[220px] flex-1">
            Rechercher
            <input
              className="bo-field"
              type="search"
              placeholder="N° dossier, shipping mark, nom, société, contenu…"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
            />
          </label>
          <label className="bo-label">
            Statut
            <select className="bo-field" value={statut} onChange={(e) => setStatut(e.target.value as StatutDossier | "")}>
              <option value="">Tous</option>
              {ordreStatutsDossier.map((s) => (
                <option key={s} value={s}>
                  {libellesStatutDossier[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="bo-label">
            Type d’envoi
            <select className="bo-field" value={mode} onChange={(e) => setMode(e.target.value as ModeExpedition | "")}>
              <option value="">Tous</option>
              <option value="groupage">Groupage</option>
              <option value="conteneur_plein">Conteneur plein (FCL)</option>
            </select>
          </label>
          {peutCreer && (
            <button
              ref={boutonRef}
              type="button"
              className="bo-b bo-b-o"
              aria-expanded={ouvert === "nouveau"}
              onClick={() => (ouvert === "nouveau" ? fermer() : ouvrir("nouveau"))}
            >
              + Nouveau dossier
            </button>
          )}
        </div>
        {maSection && (
          <label className="bo-check">
            <input type="checkbox" checked={aCompleter} onChange={(e) => setACompleter(e.target.checked)} /> Seulement les dossiers qui attendent ma saisie
          </label>
        )}

        {ouvert === "nouveau" && peutCreer && pays.donnees && (
          <CreationDossier onFermer={fermer} onCree={(id) => ouvrir(String(id))} />
        )}
        {enFiche && pays.donnees && <DossierFiche dossier={enFiche} pays={pays.donnees} onFermer={fermer} />}

        {erreur ? (
          <EtatErreur erreur={erreur} />
        ) : chargement || !visibles ? (
          <ChargementListe lignes={5} hauteur="h-12" libelle="Chargement des dossiers…" />
        ) : visibles.length === 0 && !filtreColonne ? (
          <EtatVide icone="▣">
            {aCompleter
              ? "Aucun dossier n’attend votre saisie. Décochez le filtre pour voir tous les dossiers."
              : q || statut
                ? "Aucun dossier ne correspond à ces critères."
                : "Aucun dossier. Le commercial en ouvre un avec « + Nouveau dossier »."}
          </EtatVide>
        ) : (
          <div className="bo-card overflow-x-auto" role="region" aria-label="Tableau des dossiers" tabIndex={0}>
            <table className="bo-tb">
              <thead>
                <tr className="[&>th]:align-top">
                  <th scope="col">Dossier</th>
                  <th scope="col">Client</th>
                  <th scope="col">
                    Destination
                    <select
                      className="bo-field mt-1 !min-h-9 min-w-[130px] !py-1 text-[13px] font-normal normal-case tracking-normal"
                      aria-label="Filtrer par destination"
                      value={paysId}
                      onChange={(e) => setPaysId(e.target.value ? Number(e.target.value) : "")}
                    >
                      <option value="">Toutes</option>
                      {mesPays?.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nom}
                        </option>
                      ))}
                    </select>
                  </th>
                  <th scope="col">Contenu</th>
                  <th scope="col">Grandes étapes</th>
                  <th scope="col">Statut</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibles.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#5A6987]">
                      Aucun dossier pour {paysId !== "" && mode !== "" ? "ces filtres" : paysId !== "" ? "cette destination" : "ce type d’envoi"}.{" "}
                      <button
                        type="button"
                        className="font-semibold text-[#0A2463] underline"
                        onClick={() => {
                          setPaysId("");
                          setMode("");
                        }}
                      >
                        Voir tous les dossiers
                      </button>
                    </td>
                  </tr>
                )}
                {visibles.map((d) => {
                  const derniere = d.etapes.at(-1);
                  return (
                    <tr key={d.id} className={ouvert === String(d.id) ? "[&>td]:!bg-[#FFF8EE]" : undefined}>
                      <td className="whitespace-nowrap">
                        <strong className="text-[#0A2463]">{d.numero}</strong>
                        <span className="block text-xs text-[#5A6987]">{formatDateCourte(d.created_at)}</span>
                      </td>
                      <td>
                        <strong className="whitespace-nowrap text-[#0A2463]">{d.utilisateur.shipping_mark ?? d.utilisateur.email}</strong>
                        <span className="block text-xs text-[#5A6987]">
                          {[d.utilisateur.prenom, d.utilisateur.nom].filter(Boolean).join(" ")}
                          {d.utilisateur.societe && <> · {d.utilisateur.societe}</>}
                        </span>
                      </td>
                      <td>{d.pays?.nom ?? <span className="text-[#5A6987]">—</span>}</td>
                      <td className="max-w-[220px]">
                        {d.contenu ?? <span className="text-[#5A6987]">Demande à saisir</span>}
                        {d.mode_expedition && (
                          <span className="block text-xs text-[#5A6987]">
                            {d.mode_expedition === "conteneur_plein" ? "Conteneur plein (FCL)" : libellesModeExpedition[d.mode_expedition]}
                          </span>
                        )}
                      </td>
                      <td>
                        <Avancement statut={d.statut} />
                      </td>
                      <td>
                        <Pill ton={tonStatut(d.statut)}>{libellesStatutDossier[d.statut]}</Pill>
                        {derniere && (
                          <span className="mt-1 block text-xs text-[#5A6987]">
                            {formatDateCourte(derniere.date)}
                            {derniere.notifie_le ? " · e-mail envoyé" : " · pas d’e-mail"}
                            {derniere.administrateur && <span className="block">par {derniere.administrateur.nom}</span>}
                          </span>
                        )}
                      </td>
                      <td>
                        <span className="flex flex-wrap gap-2">
                          <button type="button" className={`bo-b ${attendMoi(d) ? "bo-b-n" : "bo-b-l"}`} onClick={() => ouvrir(String(d.id))}>
                            {attendMoi(d) ? "Compléter" : "Ouvrir"}
                            <span className="sr-only"> le dossier {d.numero}</span>
                          </button>
                          {admin.role === "admin" && (
                            <button type="button" className="bo-b bo-b-r" disabled={enCours === d.id} onClick={() => supprimer(d)}>
                              Supprimer<span className="sr-only"> le dossier {d.numero}</span>
                            </button>
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
