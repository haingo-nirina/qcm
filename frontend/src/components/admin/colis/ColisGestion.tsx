"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useRef, useState } from "react";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { useConfirmation } from "@/components/admin/ui/ConfirmDialog";
import { ChargementListe, EtatErreur, EtatVide } from "@/components/admin/ui/etats";
import { Pill, type TonPill } from "@/components/admin/ui/Pill";
import { useToast } from "@/components/admin/ui/Toaster";
import { rubriqueDe } from "@/lib/admin-rubriques";
import { formatDateCourte } from "@/lib/dates";
import { libellesStatutColis, mesuresColis, ordreStatutsColis } from "@/lib/libelles";
import { useDonnees } from "@/lib/useDonnees";
import { getColisAdmin, supprimerColis } from "@/services/colis";
import { getPays } from "@/services/departs";
import type { ColisAdmin, Id, StatutColis } from "@/types";
import { ColisForm } from "./ColisForm";
import { EtapeDialog } from "./EtapeDialog";

const tonStatut: Record<StatutColis, TonPill> = {
  recu_entrepot: "bleu",
  expedie: "bleu",
  en_transit: "bleu",
  arrive_madagascar: "orange",
  en_dedouanement: "orange",
  disponible: "vert",
  livre: "gris",
};

/**
 * Rubrique Colis : QCM enregistre les colis reçus à l'entrepôt (client retrouvé par son shipping mark)
 * et les fait avancer d'étape ; le client est prévenu par e-mail. Formulaire ouvert dans l'URL : ?edition=nouveau ou ?edition=3.
 */
export function ColisGestion() {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const confirmer = useConfirmation();
  const edition = useSearchParams().get("edition");
  const [recherche, setRecherche] = useState("");
  const [statut, setStatut] = useState<StatutColis | "">("");
  const [paysId, setPaysId] = useState<Id | "">("");
  const [etape, setEtape] = useState<ColisAdmin | null>(null);
  const [enCours, setEnCours] = useState<Id | null>(null);
  const boutonAjouterRef = useRef<HTMLButtonElement>(null);

  const q = useDeferredValue(recherche.trim());
  const pays = useDonnees("pays", getPays);
  const { donnees: colis, chargement, erreur } = useDonnees(`colis-admin:${q}:${statut}:${paysId}`, () =>
    getColisAdmin({ recherche: q, statut: statut || undefined, pays_id: paysId || undefined }),
  );

  const enEdition = edition && edition !== "nouveau" ? colis?.find((c) => String(c.id) === edition) : undefined;
  const formOuvert = Boolean(pays.donnees) && (edition === "nouveau" || Boolean(enEdition));

  function ouvrir(v: string | null) {
    router.replace(v ? `${pathname}?edition=${v}` : pathname, { scroll: false });
  }
  function fermer() {
    ouvrir(null);
    requestAnimationFrame(() => boutonAjouterRef.current?.focus());
  }

  async function supprimer(c: ColisAdmin) {
    const ok = await confirmer({
      titre: `Supprimer le colis n° ${c.id} ?`,
      message: `Le colis de ${c.utilisateur.shipping_mark} (${c.nombre_cartons} carton(s), ${c.pays.nom}) disparaîtra aussi de son espace client. Cette action est définitive.`,
      confirmer: "Supprimer",
      danger: true,
    });
    if (!ok) return;
    setEnCours(c.id);
    try {
      await supprimerColis(c.id);
      toast.succes("Colis supprimé.");
      if (edition === String(c.id)) ouvrir(null);
    } catch (e) {
      toast.erreur(e);
    } finally {
      setEnCours(null);
    }
  }

  return (
    <>
      <AdminPageHeader titre="Colis clients" description={rubriqueDe(pathname)?.description} />
      <div className="bo-fade flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="bo-label min-w-[220px] flex-1">
            Rechercher
            <input
              className="bo-field"
              type="search"
              placeholder="Shipping mark, nom, société, contenu…"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
            />
          </label>
          <label className="bo-label">
            Étape
            <select className="bo-field" value={statut} onChange={(e) => setStatut(e.target.value as StatutColis | "")}>
              <option value="">Toutes</option>
              {ordreStatutsColis.map((s) => (
                <option key={s} value={s}>
                  {libellesStatutColis[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="bo-label">
            Origine
            <select className="bo-field" value={paysId} onChange={(e) => setPaysId(e.target.value ? Number(e.target.value) : "")}>
              <option value="">Toutes</option>
              {pays.donnees?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom}
                </option>
              ))}
            </select>
          </label>
          <button
            ref={boutonAjouterRef}
            type="button"
            className="bo-b bo-b-o"
            aria-expanded={edition === "nouveau"}
            onClick={() => (edition === "nouveau" ? fermer() : ouvrir("nouveau"))}
          >
            + Enregistrer un colis
          </button>
        </div>

        {formOuvert && pays.donnees && <ColisForm key={edition} colis={enEdition ?? null} pays={pays.donnees} onFermer={fermer} />}

        {erreur ? (
          <EtatErreur erreur={erreur} />
        ) : chargement || !colis ? (
          <ChargementListe lignes={5} hauteur="h-12" libelle="Chargement des colis…" />
        ) : colis.length === 0 ? (
          <EtatVide icone="▣">
            {q || statut || paysId ? "Aucun colis ne correspond à ces critères." : "Aucun colis enregistré. Ajoutez-en un avec « + Enregistrer un colis »."}
          </EtatVide>
        ) : (
          <div className="bo-card overflow-x-auto" role="region" aria-label="Tableau des colis" tabIndex={0}>
            <table className="bo-tb">
              <thead>
                <tr>
                  <th scope="col">Colis</th>
                  <th scope="col">Client</th>
                  <th scope="col">Origine</th>
                  <th scope="col">Contenu</th>
                  <th scope="col">Arrivée estimée</th>
                  <th scope="col">Étape</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {colis.map((c) => {
                  const derniere = c.etapes.at(-1);
                  return (
                    <tr key={c.id} className={edition === String(c.id) ? "[&>td]:!bg-[#FFF8EE]" : undefined}>
                      <td className="whitespace-nowrap">
                        <strong className="text-[#0A2463]">n° {c.id}</strong>
                        <span className="block text-xs text-[#5A6987]">{formatDateCourte(c.created_at)}</span>
                      </td>
                      <td>
                        <strong className="whitespace-nowrap text-[#0A2463]">{c.utilisateur.shipping_mark}</strong>
                        <span className="block text-xs text-[#5A6987]">
                          {[c.utilisateur.prenom, c.utilisateur.nom].filter(Boolean).join(" ")}
                          {c.utilisateur.societe && <> · {c.utilisateur.societe}</>}
                        </span>
                      </td>
                      <td>{c.pays.nom}</td>
                      <td>
                        {c.nombre_cartons} carton{c.nombre_cartons > 1 ? "s" : ""}
                        {mesuresColis(c) && <span className="block text-xs text-[#5A6987]">{mesuresColis(c)}</span>}
                        {c.photo_url && (
                          <a href={c.photo_url} target="_blank" rel="noopener noreferrer" className="text-xs text-[#1D4ED8] underline">
                            Photo
                          </a>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-[#5A6987]">{c.arrivee_estimee ? formatDateCourte(c.arrivee_estimee) : "-"}</td>
                      <td>
                        <Pill ton={tonStatut[c.statut]}>{libellesStatutColis[c.statut]}</Pill>
                        {derniere && (
                          <span className="mt-1 block text-xs text-[#5A6987]">
                            {formatDateCourte(derniere.date)}
                            {derniere.notifie_le ? " · e-mail envoyé" : " · pas d’e-mail"}
                          </span>
                        )}
                      </td>
                      <td>
                        <span className="flex flex-wrap gap-2">
                          <button type="button" className="bo-b bo-b-n" onClick={() => setEtape(c)}>
                            Changer d’étape<span className="sr-only"> du colis n° {c.id}</span>
                          </button>
                          <button type="button" className="bo-b bo-b-l" onClick={() => ouvrir(String(c.id))}>
                            Modifier<span className="sr-only"> le colis n° {c.id}</span>
                          </button>
                          <button type="button" className="bo-b bo-b-r" disabled={enCours === c.id} onClick={() => supprimer(c)}>
                            Supprimer<span className="sr-only"> le colis n° {c.id}</span>
                          </button>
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
      {etape && <EtapeDialog key={etape.id} colis={etape} onFermer={() => setEtape(null)} />}
    </>
  );
}
