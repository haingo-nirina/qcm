import type { CategoriePublication, StatutColis, StatutDepart } from "@/types";

/** Libellés affichés (site public et back-office). */
export const libellesCategorie: Record<CategoriePublication, string> = {
  arrivage: "Arrivage",
  depart_groupage: "Départ groupage",
  evenement: "Événement",
  actualite: "Actualité",
};

export const libellesStatutDepart: Record<StatutDepart, string> = {
  ouvert: "Ouvert",
  bientot_complet: "Bientôt complet",
  ferme: "Fermé",
};

/** Étapes du suivi des colis, dans l'ordre. */
export const ordreStatutsColis: StatutColis[] = [
  "recu_entrepot",
  "expedie",
  "en_transit",
  "arrive_madagascar",
  "en_dedouanement",
  "disponible",
  "livre",
];

export const libellesStatutColis: Record<StatutColis, string> = {
  recu_entrepot: "Réception du colis à l’entrepôt",
  expedie: "Départ du navire",
  en_transit: "Marchandise en cours d’acheminement",
  arrive_madagascar: "Arrivée du navire",
  en_dedouanement: "Dédouanement",
  disponible: "Marchandise disponible pour retrait",
  livre: "Marchandise livrée au client",
};

/** « 340,5 kg · 2,4 m³ » (vide si ni poids ni volume). */
export function mesuresColis(c: { poids_kg: number | null; volume_m3: number | null }): string {
  const n = (x: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(x);
  return [c.poids_kg ? `${n(c.poids_kg)} kg` : null, c.volume_m3 ? `${n(c.volume_m3)} m³` : null].filter(Boolean).join(" · ");
}
