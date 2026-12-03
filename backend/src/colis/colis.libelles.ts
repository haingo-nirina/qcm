import type { LieuArrivee, ModeTransport, StatutColis } from '../generated/prisma/client.js';

/** Étapes du suivi, dans l'ordre. */
export const ORDRE_STATUTS: StatutColis[] = [
  'recu_entrepot',
  'expedie',
  'arrive_madagascar',
  'en_dedouanement',
  'disponible',
  'livre',
];

export const LIBELLES_STATUT: Record<StatutColis, string> = {
  recu_entrepot: 'Reçu à l’entrepôt d’origine',
  expedie: 'Expédié',
  arrive_madagascar: 'Arrivé à Madagascar',
  en_dedouanement: 'En dédouanement',
  disponible: 'Disponible à l’agence',
  livre: 'Livré / Retiré',
};

export const LIBELLES_TRANSPORT: Record<ModeTransport, string> = { maritime: 'bateau', aerien: 'avion' };
export const LIBELLES_LIEU: Record<LieuArrivee, string> = { toamasina: 'Toamasina', ivato: 'Ivato' };
