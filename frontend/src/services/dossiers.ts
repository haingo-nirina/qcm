import type {
  ClientAdmin,
  ClientDossier,
  Dossier,
  DossierAdmin,
  FiltresDossiers,
  Id,
  SaisieCommercial,
  SaisieImportation,
  SaisiePartenaire,
  SaisieSuivi,
  SectionDossier,
} from "@/types";
import { api, ErreurApi } from "./api";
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

/** Client d'un shipping mark, ou null s'il n'existe pas. API : GET /api/admin/clients/:shippingMark */
export async function getClientParShippingMark(mark: string): Promise<ClientDossier | null> {
  try {
    return await api.get<ClientDossier>(`/admin/clients/${encodeURIComponent(mark.trim())}`);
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

/** Ouvre un dossier (numéro généré si vide). API : POST /api/admin/dossiers */
export function creerDossier(s: SaisieCommercial & { shipping_mark: string; numero: string | null; notifier: boolean }): Promise<DossierAdmin> {
  return ecrire(() => api.post<DossierAdmin>("/admin/dossiers", s));
}

type SaisieSection = { commercial: SaisieCommercial; partenaire: SaisiePartenaire; importation: SaisieImportation };

/** Enregistre une grande étape ; le statut est recalculé par l'API. API : PUT /api/admin/dossiers/:id/{section} */
export function enregistrerSection<S extends SectionDossier>(id: Id, section: S, s: SaisieSection[S], notifier: boolean): Promise<DossierAdmin> {
  return ecrire(() => api.put<DossierAdmin>(`/admin/dossiers/${id}/${section}`, { ...s, notifier }));
}

/** Arrivée estimée et message au client. API : PUT /api/admin/dossiers/:id/suivi */
export function enregistrerSuivi(id: Id, s: SaisieSuivi): Promise<DossierAdmin> {
  return ecrire(() => api.put<DossierAdmin>(`/admin/dossiers/${id}/suivi`, s));
}

/** API : DELETE /api/admin/dossiers/:id */
export async function supprimerDossier(id: Id): Promise<void> {
  await ecrire(() => api.delete(`/admin/dossiers/${id}`));
}
