"use client";

import { usePathname } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import {
  ChargementListe,
  EtatErreur,
  EtatVide,
} from "@/components/admin/ui/etats";
import { Pill } from "@/components/admin/ui/Pill";
import { rubriqueDe } from "@/lib/admin-rubriques";
import { formatDateCourte } from "@/lib/dates";
import { useDonnees } from "@/lib/useDonnees";
import { getClients } from "@/services/dossiers";
import type { ClientAdmin } from "@/types";

const nomComplet = (c: ClientAdmin) =>
  [c.prenom, c.nom].filter(Boolean).join(" ");

/** Rubrique Clients : les clients inscrits avec le formulaire de l'espace client (lecture seule). */
export function ClientsListe() {
  const pathname = usePathname();
  const { donnees, chargement, erreur } = useDonnees(
    "clients-admin",
    getClients,
  );
  const [recherche, setRecherche] = useState("");
  const q = useDeferredValue(recherche.trim().toLowerCase());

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
            Aucun client pour l’instant. Les visiteurs s’inscrivent depuis
            l’espace client du site.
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
                      <th scope="col">Inscription</th>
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
                        <td>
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
                        </td>
                        <td className="whitespace-nowrap font-mono text-[13px]">
                          {c.shipping_mark ?? "—"}
                        </td>
                        <td className="whitespace-nowrap text-[#5A6987]">
                          {formatDateCourte(c.created_at)}
                        </td>
                        <td className="text-center">{c.nombre_dossiers}</td>
                        <td>
                          {c.bloque ? (
                            <Pill ton="rouge">Bloqué</Pill>
                          ) : (
                            <Pill ton="vert">Actif</Pill>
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
