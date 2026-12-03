/**
 * Shipping mark d'un client : la marque qu'il inscrit sur ses cartons, valable pour toutes les
 * origines (Chine, Dubaï, Indonésie, Inde). Format : KOTO-QCM ; si ce nom est déjà pris,
 * KOTO2-QCM, KOTO3-QCM…
 */

const LONGUEUR_MAX_NOM = 16;

/** « Rakoto-Andria » → « RAKOTOANDRIA » (majuscules, sans accents, espaces ni ponctuation). */
export function nomShippingMark(nom: string): string {
  const base = nom
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, LONGUEUR_MAX_NOM);
  return base || 'CLIENT';
}

/** n-ième proposition : 1 → KOTO-QCM, 2 → KOTO2-QCM… */
export const shippingMark = (nom: string, n = 1) => `${nomShippingMark(nom)}${n > 1 ? n : ''}-QCM`;

/** Premier shipping mark libre pour ce nom, d'après ceux déjà attribués. */
export function premierLibre(nom: string, pris: Iterable<string>): string {
  const occupes = new Set(pris);
  for (let n = 1; ; n++) {
    const candidat = shippingMark(nom, n);
    if (!occupes.has(candidat)) return candidat;
  }
}
