import type {
  ClientAdmin,
  Dossier,
  DossierAdmin,
  FiltresDossiers,
  Id,
  SaisieCommercial,
  SaisieImportation,
  SaisiePartenaire,
  SaisieSuivi,
  SectionDossier,
  TypePiece,
} from "@/types";
import { api, ErreurApi, urlApi } from "./api";
import { signalerChangement } from "./evenements";

function requete(f: FiltresDossiers): string {
  const p = new URLSearchParams();
  if (f.statut) p.set("statut", f.statut);
  if (f.pays_id) p.set("pays_id", String(f.pays_id));
  if (f.recherche?.trim()) p.set("recherche", f.recherche.trim());
  const q = p.toString();
  return q ? `?${q}` : "";
}

/* ======================= Espace client ======================= */

/** Les dossiers du client connecté (et seulement les siens). API : GET /api/espace-client/dossiers */
export function getMesDossiers(f: FiltresDossiers = {}): Promise<Dossier[]> {
  return api.get<Dossier[]>(`/espace-client/dossiers${requete(f)}`);
}

/* ======================= Back-office (admin, commercial, partenaire, importation) ======================= */

/** API : GET /api/admin/dossiers?recherche=&statut=&pays_id= */
export function getDossiersAdmin(f: FiltresDossiers = {}): Promise<DossierAdmin[]> {
  return api.get<DossierAdmin[]>(`/admin/dossiers${requete(f)}`);
}

/** Clients inscrits avec le formulaire de l'espace client. API : GET /api/admin/clients */
export function getClients(): Promise<ClientAdmin[]> {
  return api.get<ClientAdmin[]>("/admin/clients");
}

/** Client d'un e-mail, ou null s'il n'existe pas (nouveau client). API : GET /api/admin/clients/par-email/:email */
export async function getClientParEmail(email: string): Promise<ClientAdmin | null> {
  try {
    return await api.get<ClientAdmin>(`/admin/clients/par-email/${encodeURIComponent(email.trim())}`);
  } catch (e) {
    if (e instanceof ErreurApi && e.statut === 404) return null;
    throw e;
  }
}

async function ecrire<T>(appel: () => Promise<T>): Promise<T> {
  try {
    const r = await appel();
    signalerChangement();
    return r;
  } catch (e) {
    if (e instanceof ErreurApi && e.statut === 404 && e.message.includes("n’existe plus")) throw new Error("Ce dossier n’existe plus.");
    throw e;
  }
}

/** Attribue (ou modifie) le shipping mark d'un client ; e-mail au client si notifier. API : PUT /api/admin/clients/:id/shipping-mark */
export async function attribuerShippingMark(id: Id, shipping_mark: string, notifier: boolean): Promise<ClientAdmin> {
  const r = await api.put<ClientAdmin>(`/admin/clients/${id}/shipping-mark`, { shipping_mark, notifier });
  signalerChangement();
  return r;
}

/** Renvoie le lien « Créez votre mot de passe » (client pas encore activé). API : POST /api/admin/clients/:id/invitation */
export async function renvoyerInvitation(id: Id): Promise<ClientAdmin> {
  const r = await api.post<ClientAdmin>(`/admin/clients/${id}/invitation`, {});
  signalerChangement();
  return r;
}

/**
 * Corrige l'e-mail d'un client pas encore activé ; le lien part à la nouvelle adresse.
 * API : PUT /api/admin/clients/:id/email
 */
export async function modifierEmailClient(id: Id, email: string): Promise<ClientAdmin & { invitation: "envoyee" | "echec" | null }> {
  const r = await api.put<ClientAdmin & { invitation: "envoyee" | "echec" | null }>(`/admin/clients/${id}/email`, { email });
  signalerChangement();
  return r;
}

/** Nouveau client : son compte est créé avec le dossier (ignoré si l'e-mail correspond à un client existant). */
export interface NouveauClient {
  nom: string | null;
  prenom: string | null;
  societe: string | null;
  telephone: string | null;
  shipping_mark: string | null;
}

/** invitation : lien « Créez votre mot de passe » envoyé (ou en échec) au client qui n'a pas encore de mot de passe. */
export type DossierCree = DossierAdmin & { invitation: "envoyee" | "echec" | null };

/**
 * Ouvre un dossier (statut « Dossier créé », numéro généré si vide) ; la demande client se saisit ensuite sur la fiche.
 * Le client est retrouvé par son e-mail ; s'il n'existe pas, l'API le crée dans la même transaction que le dossier
 * (tout ou rien). API : POST /api/admin/dossiers
 */
export function creerDossier(s: NouveauClient & { email: string; numero: string | null; notifier: boolean }): Promise<DossierCree> {
  return ecrire(() => api.post<DossierCree>("/admin/dossiers", s));
}

type SaisieSection = { commercial: SaisieCommercial; partenaire: SaisiePartenaire; importation: SaisieImportation };

/** Enregistre une grande étape ; le statut est recalculé par l'API. API : PUT /api/admin/dossiers/:id/{section} */
export function enregistrerSection<S extends SectionDossier>(id: Id, section: S, s: SaisieSection[S], notifier: boolean): Promise<DossierAdmin> {
  return ecrire(() => api.put<DossierAdmin>(`/admin/dossiers/${id}/${section}`, { ...s, notifier }));
}

/**
 * Dépose (ou remplace) une pièce justificative : PDF, JPG ou PNG, 5 Mo maximum. Le statut est recalculé à
 * l'enregistrement de l'étape « Commercial » qui suit. API : POST /api/admin/dossiers/:id/pieces/:type
 */
export function deposerPiece(id: Id, type: TypePiece, fichier: File): Promise<DossierAdmin> {
  const f = new FormData();
  f.append("fichier", fichier);
  return ecrire(() => api.post<DossierAdmin>(`/admin/dossiers/${id}/pieces/${type}`, f));
}

/** Retire une pièce ; le statut recule si elle était nécessaire. API : DELETE /api/admin/dossiers/:id/pieces/:type */
export function retirerPiece(id: Id, type: TypePiece): Promise<DossierAdmin> {
  return ecrire(() => api.delete<DossierAdmin>(`/admin/dossiers/${id}/pieces/${type}`));
}

/**
 * Lien d'une pièce (cookie de session du back-office) : ouverte dans le navigateur, ou enregistrée sous son nom
 * d'origine avec `telecharger`. API : GET /api/admin/dossiers/:id/pieces/:type[?telecharger=1]
 */
export const urlPiece = (id: Id, type: TypePiece, version: string, telecharger = false) =>
  urlApi(`/admin/dossiers/${id}/pieces/${type}?v=${encodeURIComponent(version)}${telecharger ? "&telecharger=1" : ""}`);

/** Arrivée estimée et message au client. API : PUT /api/admin/dossiers/:id/suivi */
export function enregistrerSuivi(id: Id, s: SaisieSuivi): Promise<DossierAdmin> {
  return ecrire(() => api.put<DossierAdmin>(`/admin/dossiers/${id}/suivi`, s));
}

/** API : DELETE /api/admin/dossiers/:id */
export async function supprimerDossier(id: Id): Promise<void> {
  await ecrire(() => api.delete(`/admin/dossiers/${id}`));
}
