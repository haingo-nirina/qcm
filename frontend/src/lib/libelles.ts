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
  "arrive_madagascar",
  "en_dedouanement",
  "disponible",
  "livre",
];

export const libellesStatutColis: Record<StatutColis, string> = {
  recu_entrepot: "Reçu à l’entrepôt d’origine",
  expedie: "Expédié",
  arrive_madagascar: "Arrivé à Madagascar",
  en_dedouanement: "En dédouanement",
  disponible: "Disponible à l’agence",
  livre: "Livré / Retiré",
};

/** Détail affiché sous une étape (transport uniquement maritime). */
export function precisionEtape(statut: StatutColis): string | null {
  return statut === "expedie" ? "Par bateau" : null;
}

/** « 340,5 kg · 2,4 m³ » (vide si ni poids ni volume). */
export function mesuresColis(c: { poids_kg: number | null; volume_m3: number | null }): string {
  const n = (x: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(x);
  return [c.poids_kg ? `${n(c.poids_kg)} kg` : null, c.volume_m3 ? `${n(c.volume_m3)} m³` : null].filter(Boolean).join(" · ");
}
