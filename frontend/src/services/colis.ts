import type { ClientColis, Colis, ColisAdmin, ColisSaisie, FiltresColis, Id, StatutColis } from "@/types";
import { api, ErreurApi } from "./api";
import { signalerChangement } from "./evenements";

function requete(f: FiltresColis): string {
  const p = new URLSearchParams();
  if (f.statut) p.set("statut", f.statut);
  if (f.pays_id) p.set("pays_id", String(f.pays_id));
  if (f.recherche?.trim()) p.set("recherche", f.recherche.trim());
  const q = p.toString();
  return q ? `?${q}` : "";
}

/* ======================= Espace client ======================= */

/** Les colis du client connecté (et seulement les siens). API : GET /api/espace-client/colis */
export function getMesColis(f: FiltresColis = {}): Promise<Colis[]> {
  return api.get<Colis[]>(`/espace-client/colis${requete(f)}`);
}

/* ======================= Back-office (rôle admin) ======================= */

/** API : GET /api/admin/colis?recherche=&statut=&pays_id= */
export function getColisAdmin(f: FiltresColis = {}): Promise<ColisAdmin[]> {
  return api.get<ColisAdmin[]>(`/admin/colis${requete(f)}`);
}

/** Client d'un shipping mark, ou null s'il n'existe pas. API : GET /api/admin/clients/:shippingMark */
export async function getClientParShippingMark(mark: string): Promise<ClientColis | null> {
  try {
    return await api.get<ClientColis>(`/admin/clients/${encodeURIComponent(mark.trim())}`);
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
    if (e instanceof ErreurApi && e.statut === 404 && e.message.includes("n’existe plus")) throw new Error("Ce colis n’existe plus.");
    throw e;
  }
}

/** Colis reçu à l'entrepôt ; le client est prévenu par e-mail si `notifier`. API : POST /api/admin/colis */
export function creerColis(s: ColisSaisie & { shipping_mark: string; notifier: boolean }): Promise<ColisAdmin> {
  return ecrire(() => api.post<ColisAdmin>("/admin/colis", s));
}

/** API : PUT /api/admin/colis/:id */
export function modifierColis(id: Id, s: ColisSaisie): Promise<ColisAdmin> {
  return ecrire(() => api.put<ColisAdmin>(`/admin/colis/${id}`, s));
}

/** Nouvelle étape (e-mail au client si `notifier`). API : POST /api/admin/colis/:id/etapes */
export function changerEtapeColis(id: Id, statut: StatutColis, commentaire: string | null, notifier: boolean): Promise<ColisAdmin> {
  return ecrire(() => api.post<ColisAdmin>(`/admin/colis/${id}/etapes`, { statut, commentaire, notifier }));
}

/** API : DELETE /api/admin/colis/:id */
export async function supprimerColis(id: Id): Promise<void> {
  await ecrire(() => api.delete(`/admin/colis/${id}`));
}
