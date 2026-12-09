/**
 * Shipping mark d'un client : la marque qu'il inscrit sur ses cartons, valable pour toutes les
 * origines (Chine, Dubaï, Indonésie, Inde). Elle n'est plus générée à l'inscription : l'équipe
 * commerciale l'attribue depuis le back-office (rubrique Clients), car deux clients peuvent porter
 * le même nom de famille (un père et son fils « Rakoto ») et des marques existent déjà hors du site.
 */

export const LONGUEUR_MAX_SHIPPING_MARK = 30;

/** Lettres et chiffres, groupes séparés par un tiret : RAKOTO-JEAN-QCM, RJ2-QCM… */
export const FORMAT_SHIPPING_MARK = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;

/**
 * Saisie → forme enregistrée : majuscules, sans accents ; espaces, points et tirets
 * deviennent un seul tiret. « rakoto jean - qcm » → « RAKOTO-JEAN-QCM ».
 */
export function normaliserShippingMark(saisie: string): string {
  return saisie
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .trim()
    .replace(/[\s._/–—-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Message d'erreur si la marque (déjà normalisée) n'est pas valable, sinon null. */
export function erreurShippingMark(mark: string): string | null {
  if (mark.length < 2) return 'Le shipping mark doit contenir au moins 2 caractères.';
  if (mark.length > LONGUEUR_MAX_SHIPPING_MARK) {
    return `Le shipping mark ne doit pas dépasser ${LONGUEUR_MAX_SHIPPING_MARK} caractères.`;
  }
  if (!FORMAT_SHIPPING_MARK.test(mark)) {
    return 'Le shipping mark ne peut contenir que des lettres, des chiffres et des tirets (ex. RAKOTO-JEAN-QCM).';
  }
  return null;
}
