"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { AdminPageHeader } from "@/components/admin/layout/AdminPageHeader";
import { useAdminSession } from "@/components/admin/layout/AdminSession";
import { useConfirmation } from "@/components/admin/ui/ConfirmDialog";
import { ChargementListe, EtatErreur, EtatVide } from "@/components/admin/ui/etats";
import { Onglets } from "@/components/admin/ui/Onglets";
import { Pill } from "@/components/admin/ui/Pill";
import { useToast } from "@/components/admin/ui/Toaster";
import { rubriqueDe } from "@/lib/admin-rubriques";
import { formatDateCourte } from "@/lib/dates";
import { useDonnees } from "@/lib/useDonnees";
import { changerActivationAdministrateur, getAdministrateurs, modifierPaysAdministrateur, modifierRoleAdministrateur } from "@/services/administrateurs";
import { getPays } from "@/services/departs";
import type { Administrateur, Id, RoleAdmin } from "@/types";
import { AdminForm } from "./AdminForm";
import { ChoixPays } from "./ChoixPays";
import { aidesRole, libellesRole } from "@/lib/libelles";


type FiltreRole = RoleAdmin | "tous";
const roles = Object.keys(libellesRole) as RoleAdmin[];
const lireRole = (v: string | null): FiltreRole => (roles.includes(v as RoleAdmin) ? (v as RoleAdmin) : "tous");

/**
 * Rubrique Administrateurs (rôle admin) : comptes de l'équipe, rôle, activation.
 * URL : ?role=partenaire (filtre, côté client : la liste est courte) et ?edition=nouveau (formulaire).
 */
export function AdministrateursGestion() {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const confirmer = useConfirmation();
  const { admin: moi } = useAdminSession();
  const params = useSearchParams();
  const formOuvert = params.get("edition") === "nouveau";
  const filtre = lireRole(params.get("role"));
  const { donnees, chargement, erreur } = useDonnees("administrateurs", getAdministrateurs);
  const pays = useDonnees("pays", getPays);
  const [enCours, setEnCours] = useState<Id | null>(null);
  const boutonRef = useRef<HTMLButtonElement>(null);

  function naviguer(role: FiltreRole, ouvrir: boolean) {
    const p = new URLSearchParams();
    if (role !== "tous") p.set("role", role);
    if (ouvrir) p.set("edition", "nouveau");
    const s = p.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }

  function basculerForm(ouvrir: boolean) {
    naviguer(filtre, ouvrir);
    if (!ouvrir) requestAnimationFrame(() => boutonRef.current?.focus());
  }

  const affiches = donnees?.filter((a) => filtre === "tous" || a.role === filtre);

  async function agir(a: Administrateur, action: () => Promise<void>, message: string) {
    setEnCours(a.id);
    try {
      await action();
      toast.succes(message);
    } catch (e) {
      toast.erreur(e);
    } finally {
      setEnCours(null);
    }
  }

  async function changerRole(a: Administrateur, role: RoleAdmin) {
    if (a.role === "admin" && role !== "admin") {
      const ok = await confirmer({
        titre: `Passer ${a.nom} en ${libellesRole[role].toLowerCase()} ?`,
        message: `Cette personne n’aura plus accès qu’à : ${aidesRole[role].replace(/\.$/, "").toLowerCase()}.`,
        confirmer: "Changer le rôle",
      });
      if (!ok) return;
    }
    await agir(a, () => modifierRoleAdministrateur(a.id, role), `${a.nom} est maintenant ${libellesRole[role].toLowerCase()}.`);
  }

  async function changerPays(a: Administrateur, ids: Id[]) {
    const noms = pays.donnees?.filter((p) => ids.includes(p.id)).map((p) => p.nom) ?? [];
    await agir(
      a,
      () => modifierPaysAdministrateur(a.id, ids),
      `${a.nom} traite maintenant les dossiers : ${noms.join(", ")}.`,
    );
  }

  async function basculerActivation(a: Administrateur) {
    if (a.actif) {
      const ok = await confirmer({
        titre: `Désactiver le compte de ${a.nom} ?`,
        message: "Cette personne ne pourra plus se connecter au back-office. Vous pourrez réactiver le compte à tout moment.",
        confirmer: "Désactiver",
        danger: true,
      });
      if (!ok) return;
    }
    await agir(a, () => changerActivationAdministrateur(a.id, !a.actif), a.actif ? `Compte de ${a.nom} désactivé.` : `Compte de ${a.nom} réactivé.`);
  }

  return (
    <>
      <AdminPageHeader titre="Administrateurs" description={rubriqueDe(pathname)?.description} />
      <div className="bo-fade flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Onglets
            libelle="Filtrer par rôle"
            onglets={[
              { valeur: "tous" as FiltreRole, libelle: "Tous", compteur: donnees?.length },
              ...roles.map((r) => ({ valeur: r, libelle: libellesRole[r], compteur: donnees?.filter((a) => a.role === r).length })),
            ]}
            actif={filtre}
            onChange={(r) => naviguer(r, formOuvert)}
          />
          <button ref={boutonRef} type="button" className="bo-b bo-b-o" aria-expanded={formOuvert} onClick={() => basculerForm(!formOuvert)}>
            + Ajouter un compte
          </button>
        </div>

        {formOuvert && <AdminForm pays={pays.donnees} onFermer={() => basculerForm(false)} />}

        {erreur ? (
          <EtatErreur erreur={erreur} />
        ) : chargement || !donnees || !affiches ? (
          <ChargementListe lignes={2} hauteur="h-14" libelle="Chargement des comptes…" />
        ) : affiches.length === 0 ? (
          <EtatVide icone="◉">{filtre === "tous" ? "Aucun compte." : `Aucun compte ${libellesRole[filtre].toLowerCase()}.`}</EtatVide>
        ) : (
          <div className="bo-card overflow-x-auto" role="region" aria-label="Tableau des administrateurs" tabIndex={0}>
            <table className="bo-tb">
              <thead>
                <tr>
                  <th scope="col">Nom</th>
                  <th scope="col">Rôle</th>
                  <th scope="col">Pays</th>
                  <th scope="col">Statut</th>
                  <th scope="col">Dernière connexion</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {affiches.map((a) => {
                  const estMoi = a.id === moi.id;
                  return (
                    <tr key={a.id}>
                      <td>
                        <strong className="text-[#0A2463]">{a.nom}</strong>
                        {estMoi && (
                          <Pill ton="bleu" className="ml-2">
                            Vous
                          </Pill>
                        )}
                        <br />
                        <span className="text-[#5A6987]">{a.email}</span>
                      </td>
                      <td>
                        <select
                          className="bo-field !min-h-10 max-w-[190px]"
                          aria-label={`Rôle de ${a.nom}`}
                          value={a.role}
                          disabled={estMoi || enCours === a.id}
                          title={estMoi ? "Vous ne pouvez pas modifier votre propre rôle." : undefined}
                          onChange={(e) => changerRole(a, e.target.value as RoleAdmin)}
                        >
                          {(Object.keys(libellesRole) as RoleAdmin[]).map((r) => (
                            <option key={r} value={r}>
                              {libellesRole[r]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="min-w-[180px]">
                        {a.role === "partenaire" && pays.donnees ? (
                          <ChoixPays
                            pays={pays.donnees}
                            valeur={a.pays_ids}
                            disabled={enCours === a.id}
                            onChange={(ids) => changerPays(a, ids)}
                            legende={`Pays traités par ${a.nom}`}
                          />
                        ) : (
                          <span className="text-[13px] text-[#5A6987]">{a.role === "partenaire" ? "…" : "Tous"}</span>
                        )}
                      </td>
                      <td>{a.actif ? <Pill ton="vert">Actif</Pill> : <Pill ton="gris">Désactivé</Pill>}</td>
                      <td className="whitespace-nowrap text-[#5A6987]">{a.derniere_connexion ? formatDateCourte(a.derniere_connexion) : "Jamais"}</td>
                      <td>
                        {estMoi ? (
                          <span className="text-[13px] text-[#5A6987]">—</span>
                        ) : (
                          <button type="button" className={`bo-b ${a.actif ? "bo-b-r" : "bo-b-g"}`} disabled={enCours === a.id} onClick={() => basculerActivation(a)}>
                            {a.actif ? "Désactiver" : "Réactiver"}
                            <span className="sr-only"> le compte de {a.nom}</span>
                          </button>
                        )}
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
