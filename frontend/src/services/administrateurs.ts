import type { Administrateur, AdministrateurSaisie, Id, RoleAdmin } from "@/types";
import { api, ErreurApi } from "./api";
import { signalerChangement } from "./evenements";

/* Back-office, rôle admin uniquement : l'API refuse (403) les modérateurs. */

/** Longueur minimale d'un mot de passe (identique au backend). */
export const LONGUEUR_MIN_MOT_DE_PASSE = 12;

/** API : GET /api/admin/administrateurs */
export function getAdministrateurs(): Promise<Administrateur[]> {
  return api.get<Administrateur[]>("/admin/administrateurs");
}

/** API : POST /api/admin/administrateurs  { nom, email, role, pays_ids, mot_de_passe } */
export async function creerAdministrateur(s: AdministrateurSaisie): Promise<Administrateur> {
  const a = await api.post<Administrateur>("/admin/administrateurs", {
    nom: s.nom.trim(),
    email: s.email.trim(),
    role: s.role,
    pays_ids: s.role === "partenaire" ? (s.pays_ids ?? []) : [],
    mot_de_passe: s.mot_de_passe ?? "",
  });
  signalerChangement();
  return a;
}

type Modification =
  | { role: RoleAdmin }
  | { actif: boolean }
  | { pays_ids: Id[] }
  | { nom: string; email: string }
  | { mot_de_passe: string };

async function modifier(id: Id, corps: Modification): Promise<void> {
  try {
    await api.patch(`/admin/administrateurs/${id}`, corps);
  } catch (e) {
    if (e instanceof ErreurApi && e.statut === 404) throw new Error("Ce compte n’existe plus.");
    throw e;
  }
  signalerChangement();
}

/** API : PATCH /api/admin/administrateurs/:id  { role } */
export const modifierRoleAdministrateur = (id: Id, role: RoleAdmin) => modifier(id, { role });

/** Un compte désactivé ne peut plus se connecter. API : PATCH /api/admin/administrateurs/:id  { actif } */
export const changerActivationAdministrateur = (id: Id, actif: boolean) => modifier(id, { actif });

/** Pays traités par un partenaire (au moins un). API : PATCH /api/admin/administrateurs/:id  { pays_ids } */
export const modifierPaysAdministrateur = (id: Id, pays_ids: Id[]) => modifier(id, { pays_ids });

/** API : PATCH /api/admin/administrateurs/:id  { nom, email } */
export const modifierInfosAdministrateur = (id: Id, nom: string, email: string) =>
  modifier(id, { nom: nom.trim(), email: email.trim() });

/**
 * Nouveau mot de passe provisoire, à transmettre à la personne : ses sessions sont fermées.
 * API : PATCH /api/admin/administrateurs/:id  { mot_de_passe }
 */
export const reinitialiserMotDePasseAdministrateur = (id: Id, mot_de_passe: string) => modifier(id, { mot_de_passe });

/** Suppression définitive (l'historique des dossiers est conservé). API : DELETE /api/admin/administrateurs/:id */
export async function supprimerAdministrateur(id: Id): Promise<void> {
  try {
    await api.delete(`/admin/administrateurs/${id}`);
  } catch (e) {
    if (e instanceof ErreurApi && e.statut === 404) throw new Error("Ce compte n’existe plus.");
    throw e;
  }
  signalerChangement();
}
