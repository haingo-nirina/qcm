import type { Session } from "@/types";
import { api, urlApi } from "./api";

/** Étiquette PDF FR/EN du shipping mark (le cookie de session suffit : lien direct). */
export const URL_ETIQUETTE = urlApi("/espace-client/etiquette.pdf");

/**
 * Espace client : inscription par e-mail validée par un code à 8 chiffres (OTP), connexion,
 * mot de passe oublié. La session est le même cookie httpOnly que pour les visiteurs Google.
 */

export interface DonneesInscription {
  nom: string;
  prenom: string;
  email: string;
  societe: string;
  telephone: string;
  mot_de_passe: string;
}

export type ObjetCode = "inscription" | "mot_de_passe";

/** Envoie le code de confirmation par e-mail. API : POST /api/auth/inscription */
export function inscrire(d: DonneesInscription) {
  return api.post<{ email: string; expire_le: string }>("/auth/inscription", d);
}

/** Crée le compte (shipping mark attribué) et connecte. API : POST /api/auth/inscription/confirmer */
export function confirmerInscription(email: string, code: string) {
  return api.post<Session>("/auth/inscription/confirmer", { email, code });
}

/** API : POST /api/auth/code/renvoyer */
export function renvoyerCode(email: string, objet: ObjetCode) {
  return api.post<{ expire_le: string | null }>("/auth/code/renvoyer", { email, objet });
}

/** API : POST /api/auth/connexion */
export function connexionClient(email: string, mot_de_passe: string) {
  return api.post<Session>("/auth/connexion", { email, mot_de_passe });
}

/** Envoie un code si un compte existe (réponse identique sinon). API : POST /api/auth/mot-de-passe-oublie */
export function motDePasseOublie(email: string) {
  return api.post<void>("/auth/mot-de-passe-oublie", { email });
}

/** API : POST /api/auth/mot-de-passe/reinitialiser */
export function reinitialiserMotDePasse(email: string, code: string, mot_de_passe: string) {
  return api.post<Session>("/auth/mot-de-passe/reinitialiser", { email, code, mot_de_passe });
}
