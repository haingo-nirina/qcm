import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { urlSite } from '../abonnes/abonnes.mails.js';

/**
 * Invitation d'un client dont le compte est ouvert par le commercial (création d'un dossier) :
 * le client reçoit un lien pour choisir son mot de passe. Le jeton (256 bits) n'est jamais stocké :
 * seule son empreinte l'est, dans codes_otp (objet « invitation », une seule invitation par adresse).
 */
export const DUREE_INVITATION_JOURS = 7;

export const empreinteInvitation = (email: string, jeton: string) =>
  createHash('sha256').update(`invitation:${email}:${jeton}`).digest('hex');

/** Nouveau jeton et la ligne codes_otp correspondante (sans l'e-mail ni l'objet). */
export function nouvelleInvitation(email: string, maintenant = Date.now()) {
  const jeton = randomBytes(32).toString('base64url');
  return {
    jeton,
    ligne: {
      code_hash: empreinteInvitation(email, jeton),
      tentatives: 0,
      expire_le: new Date(maintenant + DUREE_INVITATION_JOURS * 86_400_000),
      envoye_le: new Date(maintenant),
    },
  };
}

/** Le jeton reçu correspond-il à l'empreinte enregistrée ? (comparaison à temps constant) */
export function jetonValide(email: string, jeton: string, code_hash: string) {
  return timingSafeEqual(Buffer.from(code_hash, 'hex'), Buffer.from(empreinteInvitation(email, jeton), 'hex'));
}

/** Lien du bouton de l'e-mail : écran « Créez votre mot de passe » du site. */
export const lienInvitation = (email: string, jeton: string) =>
  `${urlSite()}/espace-client/activer?email=${encodeURIComponent(email)}&jeton=${encodeURIComponent(jeton)}`;
