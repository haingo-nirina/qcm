import type { CategoriePublication, EtapeDossierAdmin, ModeExpedition, RoleAdmin, SectionDossier, StatutDepart, StatutDossier, TypePiece } from "@/types";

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

/** Statuts des dossiers, dans l'ordre (même règle que l'API : backend/src/dossiers/dossiers.statut.ts). */
export const ordreStatutsDossier: StatutDossier[] = [
  "creation_dossier",
  "attente_devis",
  "attente_approbation",
  "approuve_client",
  "commande_client",
  "paiement_fournisseur",
  "reception_marchandise",
  "mise_fob",
  "transit_maritime",
  "arrivee_port",
  "dedouanement",
  "en_entrepot",
  "livre",
];

export const libellesStatutDossier: Record<StatutDossier, string> = {
  creation_dossier: "Dossier créé",
  attente_devis: "Attente devis",
  attente_approbation: "Attente d’approbation client",
  approuve_client: "Approuvée client",
  commande_client: "Commande client",
  paiement_fournisseur: "Paiement fournisseur",
  reception_marchandise: "Réception de la marchandise",
  mise_fob: "Mise à FOB",
  transit_maritime: "Transit maritime",
  arrivee_port: "Arrivée au port",
  dedouanement: "Dédouanement",
  en_entrepot: "Marchandise à l’entrepôt",
  livre: "Marchandise livrée / récupérée",
};

export const libellesModeExpedition: Record<ModeExpedition, string> = {
  groupage: "Groupage",
  conteneur_plein: "Conteneur plein",
};

export const libellesPiece: Record<TypePiece, string> = {
  devis: "Pièce justificative du devis",
  validation_client: "Preuve de validation du client",
  reception: "Pièce jointe",
  importation: "Pièce jointe",
};

export const sectionsDossier: SectionDossier[] = ["commercial", "partenaire", "importation"];

export const sectionDuStatut: Record<StatutDossier, SectionDossier> = {
  creation_dossier: "commercial",
  attente_devis: "commercial",
  attente_approbation: "commercial",
  approuve_client: "commercial",
  commande_client: "commercial",
  paiement_fournisseur: "partenaire",
  reception_marchandise: "partenaire",
  mise_fob: "partenaire",
  transit_maritime: "importation",
  arrivee_port: "importation",
  dedouanement: "importation",
  en_entrepot: "importation",
  livre: "importation",
};

/** Libellés des grandes étapes : équipe (back-office) et client (espace client). */
export const libellesSection: Record<SectionDossier, { equipe: string; client: string }> = {
  commercial: { equipe: "Commercial", client: "Commande" },
  partenaire: { equipe: "Partenaire", client: "Mise à FOB" },
  importation: { equipe: "Importation", client: "Importation et livraison" },
};

/** Rôles qui remplissent chaque grande étape (l'administrateur peut tout faire). */
export const rolesSection: Record<SectionDossier, RoleAdmin[]> = {
  commercial: ["admin", "commercial"],
  partenaire: ["admin", "partenaire"],
  importation: ["admin", "importation"],
};

export const statutsDeSection = (s: SectionDossier) => ordreStatutsDossier.filter((x) => sectionDuStatut[x] === s);
export const rangStatut = (s: StatutDossier) => ordreStatutsDossier.indexOf(s);

/** Grande étape terminée (coche verte) : son dernier statut est atteint. */
export function sectionTerminee(section: SectionDossier, statut: StatutDossier): boolean {
  return rangStatut(statut) >= rangStatut(statutsDeSection(section).at(-1) as StatutDossier);
}

/** Grande étape ouverte à la saisie : la précédente est terminée. */
export function sectionOuverte(section: SectionDossier, statut: StatutDossier): boolean {
  if (section === "commercial") return true;
  return sectionTerminee(section === "partenaire" ? "commercial" : "partenaire", statut);
}

export const libellesRole: Record<RoleAdmin, string> = {
  admin: "Administrateur",
  moderateur: "Modérateur",
  commercial: "Commercial",
  partenaire: "Partenaire",
  importation: "Importation",
};

/** « Nom (Rôle) » du membre de l'équipe qui a créé le dossier ou validé un statut ; null si inconnu. */
export function auteurEtape(e: Pick<EtapeDossierAdmin, "administrateur">): string | null {
  return e.administrateur ? `${e.administrateur.nom} (${libellesRole[e.administrateur.role]})` : null;
}

/** Aide affichée sous le choix du rôle. */
export const aidesRole: Record<RoleAdmin, string> = {
  admin: "Accès complet au back-office.",
  moderateur: "Tableau de bord, commentaires, expériences et demandes de devis.",
  commercial: "Dossiers : création, demande client, devis, validation du client et commande client.",
  partenaire: "Dossiers de ses pays : paiement fournisseur, réception de la marchandise et mise à FOB.",
  importation: "Dossiers : transit maritime, port, dédouanement, entrepôt et livraison.",
};

/** « 340,5 kg · 2,4 m³ » (vide si ni poids ni volume). */
export function mesures(c: { poids_kg: number | null; volume_m3: number | null }): string {
  const n = (x: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(x);
  return [c.poids_kg ? `${n(c.poids_kg)} kg` : null, c.volume_m3 ? `${n(c.volume_m3)} m³` : null].filter(Boolean).join(" · ");
}
