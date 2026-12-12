import type { Session } from "@/types";
import { api, urlApi } from "./api";

/** Étiquette PDF FR/EN du shipping mark (le cookie de session suffit : lien direct). */
export const URL_ETIQUETTE = urlApi("/espace-client/etiquette.pdf");

/**
 * Espace client : pas d'inscription libre. Le compte est ouvert par le commercial avec le premier dossier,
 * le client crée son mot de passe depuis le lien reçu par e-mail. Connexion, mot de passe oublié (code à 8 chiffres).
 * La session est le même cookie httpOnly que pour les visiteurs Google.
 */

export type ObjetCode = "mot_de_passe";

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

/** Compte ouvert par le commercial : mot de passe choisi depuis le lien de l'e-mail, puis connecté. API : POST /api/auth/invitation/activer */
export function activerCompte(email: string, jeton: string, mot_de_passe: string) {
  return api.post<Session>("/auth/invitation/activer", { email, jeton, mot_de_passe });
}

/** API : POST /api/auth/mot-de-passe/reinitialiser */
export function reinitialiserMotDePasse(email: string, code: string, mot_de_passe: string) {
  return api.post<Session>("/auth/mot-de-passe/reinitialiser", { email, code, mot_de_passe });
}
