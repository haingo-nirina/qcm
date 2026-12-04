import type { StatutColis } from '../generated/prisma/client.js';

/** Étapes du suivi, dans l'ordre. */
export const ORDRE_STATUTS: StatutColis[] = [
  'recu_entrepot',
  'expedie',
  'en_transit',
  'arrive_madagascar',
  'en_dedouanement',
  'disponible',
  'livre',
];

export const LIBELLES_STATUT: Record<StatutColis, string> = {
  recu_entrepot: 'Réception du colis à l’entrepôt',
  expedie: 'Départ du navire',
  en_transit: 'Marchandise en cours d’acheminement',
  arrive_madagascar: 'Arrivée du navire',
  en_dedouanement: 'Dédouanement',
  disponible: 'Marchandise disponible pour retrait',
  livre: 'Marchandise livrée au client',
};
