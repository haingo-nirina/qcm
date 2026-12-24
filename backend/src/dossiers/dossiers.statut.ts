import type { RoleAdmin, StatutDossier, TypePiece } from '../generated/prisma/client.js';

/** Les 3 grandes étapes du dossier, chacune remplie par une partie prenante. */
export type Section = 'commercial' | 'partenaire' | 'importation';

/** Statuts dans l'ordre, avec leur grande étape. */
export const ORDRE_STATUTS: StatutDossier[] = [
  'creation_dossier',
  'attente_devis',
  'attente_approbation',
  'approuve_client',
  'commande_client',
  'paiement_fournisseur',
  'reception_marchandise',
  'mise_fob',
  'transit_maritime',
  'arrivee_port',
  'dedouanement',
  'en_entrepot',
  'livre',
];

export const SECTION_DU_STATUT: Record<StatutDossier, Section> = {
  creation_dossier: 'commercial',
  attente_devis: 'commercial',
  attente_approbation: 'commercial',
  approuve_client: 'commercial',
  commande_client: 'commercial',
  paiement_fournisseur: 'partenaire',
  reception_marchandise: 'partenaire',
  mise_fob: 'partenaire',
  transit_maritime: 'importation',
  arrivee_port: 'importation',
  dedouanement: 'importation',
  en_entrepot: 'importation',
  livre: 'importation',
};

/** Rôles autorisés à remplir chaque grande étape (l'administrateur peut tout faire). */
export const ROLES_SECTION: Record<Section, RoleAdmin[]> = {
  commercial: ['admin', 'commercial'],
  partenaire: ['admin', 'partenaire'],
  importation: ['admin', 'importation'],
};

/** Grande étape où chaque pièce est déposée (seule son équipe peut la déposer ou la retirer). */
export const SECTION_PIECE: Record<TypePiece, Section> = {
  devis: 'commercial',
  validation_client: 'commercial',
  importation: 'importation',
  reception: 'partenaire',
};

/** Rôles qui voient la rubrique Dossiers. */
export const ROLES_DOSSIERS: RoleAdmin[] = ['admin', 'commercial', 'partenaire', 'importation'];

export const LIBELLES_STATUT: Record<StatutDossier, string> = {
  creation_dossier: 'Dossier créé',
  attente_devis: 'Attente devis',
  attente_approbation: 'Attente d’approbation client',
  approuve_client: 'Approuvée client',
  commande_client: 'Commande client',
  paiement_fournisseur: 'Paiement fournisseur',
  reception_marchandise: 'Réception de la marchandise',
  mise_fob: 'Mise à FOB',
  transit_maritime: 'Transit maritime',
  arrivee_port: 'Arrivée au port',
  dedouanement: 'Dédouanement',
  en_entrepot: 'Marchandise à l’entrepôt',
  livre: 'Marchandise livrée / récupérée',
};

/** Champs du dossier qui déclenchent les statuts (valeur vide = non renseigné). */
export type ChampsStatut = Partial<Record<(typeof CHAMPS_REQUIS)[StatutDossier][number] | 'date_recuperation', unknown>>;

/**
 * Champ requis qui peut être remplacé par un autre : la marchandise est soit livrée au client, soit récupérée
 * par lui (l'une des deux dates suffit pour « Marchandise livrée / récupérée »).
 */
const ALTERNATIVES: Partial<Record<keyof ChampsStatut, (keyof ChampsStatut)[]>> = {
  date_livraison: ['date_livraison', 'date_recuperation'],
};

/**
 * Informations à compléter pour atteindre chaque statut. « Dossier créé » est atteint dès la création
 * (e-mail du client et numéro). piece_devis / piece_validation_client : pièce justificative déposée.
 */
export const CHAMPS_REQUIS = {
  creation_dossier: [],
  attente_devis: ['pays_id', 'contenu', 'mode_expedition', 'cbm'],
  attente_approbation: ['numero_devis', 'date_devis', 'piece_devis'],
  approuve_client: ['piece_validation_client'],
  commande_client: ['reference_acceptation', 'date_acceptation'],
  paiement_fournisseur: ['reference_paiement', 'date_paiement'],
  reception_marchandise: ['numero_bon_reception', 'date_reception'],
  mise_fob: ['depart_estime'],
  transit_maritime: ['connaissement'],
  arrivee_port: ['date_arrivee_port'],
  dedouanement: ['date_dedouanement'],
  en_entrepot: ['date_entreposage'],
  /** ou date_recuperation (voir ALTERNATIVES) */
  livre: ['date_livraison'],
} as const satisfies Record<StatutDossier, readonly string[]>;

export const rang = (s: StatutDossier) => ORDRE_STATUTS.indexOf(s);
const statutsDe = (section: Section) => ORDRE_STATUTS.filter((s) => SECTION_DU_STATUT[s] === section);
export const premierStatut = (section: Section) => statutsDe(section)[0];
export const dernierStatut = (section: Section) => statutsDe(section).at(-1) as StatutDossier;

const rempli = (v: unknown) => v !== null && v !== undefined && v !== false && !(typeof v === 'string' && v.trim() === '');
/** Champ requis renseigné (ou l'un de ses remplaçants). */
const champRempli = (c: string, d: ChampsStatut) =>
  (ALTERNATIVES[c as keyof ChampsStatut] ?? [c as keyof ChampsStatut]).some((a) => rempli(d[a]));
/** Champs requis d'un statut pour ce dossier : le CBM n'est demandé qu'en groupage, le connaissement qu'en conteneur plein. */
const champsRequis = (s: StatutDossier, d: ChampsStatut): readonly string[] => {
  const ignore = d.mode_expedition === 'conteneur_plein' ? 'cbm' : d.mode_expedition === 'groupage' ? 'connaissement' : null;
  return ignore ? CHAMPS_REQUIS[s].filter((c) => c !== ignore) : CHAMPS_REQUIS[s];
};

export const statutRempli = (s: StatutDossier, d: ChampsStatut) =>
  champsRequis(s, d).every((c) => champRempli(c, d));

/**
 * Statut déjà atteint : il reste acquis tant qu'aucune de ses informations n'est effacée. Un dossier ouvert avant
 * l'ajout d'un champ obligatoire (ex. CBM, pièce du devis) ne recule donc pas quand on le réenregistre.
 */
const statutConserve = (s: StatutDossier, d: ChampsStatut, avant: ChampsStatut) =>
  champsRequis(s, d).every((c) => champRempli(c, d) || !champRempli(c, avant));

/** Grande étape terminée (coche verte) : son dernier statut est atteint. */
export const sectionTerminee = (section: Section, statut: StatutDossier) => rang(statut) >= rang(dernierStatut(section));

/** Grande étape ouverte à la saisie : la précédente est terminée. */
export function sectionOuverte(section: Section, statut: StatutDossier): boolean {
  if (section === 'commercial') return true;
  return sectionTerminee(section === 'partenaire' ? 'commercial' : 'partenaire', statut);
}

/**
 * Nouveau statut après l'enregistrement d'une grande étape.
 * Les statuts de la section se valident dans l'ordre, tant que leurs informations sont remplies.
 * - section incomplète : le statut s'arrête au dernier statut rempli (il recule si on efface une information) ;
 * - un statut déjà atteint reste acquis si ses informations manquaient déjà avant (avant = valeurs enregistrées) ;
 * - section complète : le dossier garde un statut plus avancé (étapes suivantes déjà commencées).
 * Les autres sections ne sont pas recalculées : un dossier repris de l'ancien suivi ne recule pas.
 */
export function calculerStatut(section: Section, actuel: StatutDossier, d: ChampsStatut, avant?: ChampsStatut): StatutDossier {
  const statuts = statutsDe(section);
  // Le premier statut d'une section suivante n'est atteint qu'avec ses informations ; celui du commercial est acquis
  let atteint: StatutDossier | null = section === 'commercial' ? statuts[0] : null;
  for (const s of statuts) {
    if (s === 'creation_dossier') continue;
    const acquis = avant !== undefined && rang(s) <= rang(actuel) && statutConserve(s, d, avant);
    if (!acquis && !statutRempli(s, d)) break;
    atteint = s;
  }
  const fin = statuts.at(-1) as StatutDossier;
  if (atteint === fin) return rang(actuel) > rang(fin) ? actuel : fin;
  // Section incomplète : on revient au dernier statut rempli, ou à la fin de la section précédente
  return atteint ?? ORDRE_STATUTS[rang(statuts[0]) - 1];
}

/**
 * Pays dont un compte traite les dossiers : un partenaire est limité aux pays cochés sur son compte
 * (aucun pays = aucun dossier, fermé par défaut) ; null = tous les dossiers (autres rôles).
 */
export function perimetrePays(a: { role: RoleAdmin; pays_ids: number[] }): number[] | null {
  return a.role === 'partenaire' ? a.pays_ids : null;
}

/** Statuts qui passent la main à l'équipe suivante : elle est prévenue par e-mail qu'un dossier l'attend. */
export const RELAIS: Partial<Record<StatutDossier, 'partenaire' | 'importation'>> = {
  commande_client: 'partenaire',
  mise_fob: 'importation',
};
