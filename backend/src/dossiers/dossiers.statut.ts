import type { RoleAdmin, StatutDossier } from '../generated/prisma/client.js';

/** Les 3 grandes étapes du dossier, chacune remplie par une partie prenante. */
export type Section = 'commercial' | 'partenaire' | 'importation';

/** Statuts dans l'ordre, avec leur grande étape. */
export const ORDRE_STATUTS: StatutDossier[] = [
  'creation_dossier',
  'quotation',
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
  quotation: 'commercial',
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

/** Rôles qui voient la rubrique Dossiers. */
export const ROLES_DOSSIERS: RoleAdmin[] = ['admin', 'commercial', 'partenaire', 'importation'];

export const LIBELLES_STATUT: Record<StatutDossier, string> = {
  creation_dossier: 'Création du dossier',
  quotation: 'Quotation',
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
export type ChampsStatut = Partial<Record<(typeof CHAMPS_REQUIS)[StatutDossier][number], unknown>>;

/**
 * Informations à compléter pour atteindre chaque statut. « Création du dossier » est atteint dès la création
 * (numéro, client, contenu et destination sont obligatoires).
 */
export const CHAMPS_REQUIS = {
  creation_dossier: [],
  quotation: ['numero_devis', 'date_devis'],
  commande_client: ['reference_acceptation', 'date_acceptation'],
  paiement_fournisseur: ['reference_paiement', 'date_paiement'],
  reception_marchandise: ['numero_bon_reception', 'date_reception'],
  mise_fob: ['depart_estime'],
  transit_maritime: ['connaissement'],
  arrivee_port: ['date_arrivee_port'],
  dedouanement: ['date_dedouanement'],
  en_entrepot: ['date_entreposage'],
  livre: ['date_livraison'],
} as const satisfies Record<StatutDossier, readonly string[]>;

export const rang = (s: StatutDossier) => ORDRE_STATUTS.indexOf(s);
const statutsDe = (section: Section) => ORDRE_STATUTS.filter((s) => SECTION_DU_STATUT[s] === section);
export const premierStatut = (section: Section) => statutsDe(section)[0];
export const dernierStatut = (section: Section) => statutsDe(section).at(-1) as StatutDossier;

const rempli = (v: unknown) => v !== null && v !== undefined && !(typeof v === 'string' && v.trim() === '');
export const statutRempli = (s: StatutDossier, d: ChampsStatut) =>
  CHAMPS_REQUIS[s].every((c) => rempli(d[c as keyof ChampsStatut]));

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
 * - section incomplète : le statut s'arrête au dernier statut rempli (il peut reculer si on efface une information) ;
 * - section complète : le dossier garde un statut plus avancé (étapes suivantes déjà commencées).
 * Les autres sections ne sont pas recalculées : un dossier repris de l'ancien suivi ne recule pas.
 */
export function calculerStatut(section: Section, actuel: StatutDossier, d: ChampsStatut): StatutDossier {
  const statuts = statutsDe(section);
  // Le premier statut d'une section suivante n'est atteint qu'avec ses informations ; celui du commercial est acquis
  let atteint: StatutDossier | null = section === 'commercial' ? statuts[0] : null;
  for (const s of statuts) {
    if (s === 'creation_dossier') continue;
    if (!statutRempli(s, d)) break;
    atteint = s;
  }
  const fin = statuts.at(-1) as StatutDossier;
  if (atteint === fin) return rang(actuel) > rang(fin) ? actuel : fin;
  // Section incomplète : on revient au dernier statut rempli, ou à la fin de la section précédente
  return atteint ?? ORDRE_STATUTS[rang(statuts[0]) - 1];
}

/**
 * Pays dont un compte traite les dossiers : un partenaire peut être limité à certains pays (son agence),
 * null = tous les dossiers (autres rôles, ou partenaire sans pays choisi).
 */
export function perimetrePays(a: { role: RoleAdmin; pays_ids: number[] }): number[] | null {
  return a.role === 'partenaire' && a.pays_ids.length ? a.pays_ids : null;
}

/** Statuts qui passent la main à l'équipe suivante : elle est prévenue par e-mail qu'un dossier l'attend. */
export const RELAIS: Partial<Record<StatutDossier, 'partenaire' | 'importation'>> = {
  commande_client: 'partenaire',
  mise_fob: 'importation',
};
