import { calculerStatut, perimetrePays, sectionOuverte, sectionTerminee } from './dossiers.statut.js';

const demande = { pays_id: 1, contenu: 'Vêtements', mode_expedition: 'groupage', cbm: 2.5 };
const devis = { numero_devis: 'D-12', date_devis: '2026-12-01', piece_devis: true };
const commercialComplet = { ...demande, ...devis, piece_validation_client: true, reference_acceptation: 'BC-7', date_acceptation: '2026-12-02' };

describe('calculerStatut', () => {
  it('conteneur plein : le CBM n’est pas demandé (seulement en groupage)', () => {
    const plein = { ...demande, mode_expedition: 'conteneur_plein', cbm: null };
    expect(calculerStatut('commercial', 'creation_dossier', plein)).toBe('attente_devis');
    expect(calculerStatut('commercial', 'attente_devis', plein, demande)).toBe('attente_devis');
  });

  it('commercial : dossier créé, attente devis, attente d’approbation, approuvée client, commande client', () => {
    expect(calculerStatut('commercial', 'creation_dossier', {})).toBe('creation_dossier');
    expect(calculerStatut('commercial', 'creation_dossier', { ...demande, cbm: null })).toBe('creation_dossier');
    expect(calculerStatut('commercial', 'creation_dossier', demande)).toBe('attente_devis');
    expect(calculerStatut('commercial', 'creation_dossier', { ...demande, ...devis, piece_devis: false })).toBe('attente_devis');
    expect(calculerStatut('commercial', 'creation_dossier', { ...demande, ...devis })).toBe('attente_approbation');
    expect(calculerStatut('commercial', 'creation_dossier', { ...demande, ...devis, piece_validation_client: true })).toBe('approuve_client');
    expect(calculerStatut('commercial', 'creation_dossier', commercialComplet)).toBe('commande_client');
  });

  it('les statuts se valident dans l’ordre : pas de commande sans devis validé', () => {
    expect(calculerStatut('commercial', 'creation_dossier', { ...demande, reference_acceptation: 'BC-7', date_acceptation: '2026-12-02' })).toBe(
      'attente_devis',
    );
  });

  it('une chaîne vide ne compte pas comme remplie', () => {
    expect(calculerStatut('commercial', 'creation_dossier', { ...demande, contenu: '  ' })).toBe('creation_dossier');
  });

  it('ancien dossier (sans CBM ni pièce du devis) : il ne recule pas quand on le réenregistre', () => {
    const ancien = { pays_id: 1, contenu: 'Vêtements', numero_devis: 'D-12', date_devis: '2026-12-01' };
    expect(calculerStatut('commercial', 'attente_approbation', ancien, ancien)).toBe('attente_approbation');
    const commande = { ...ancien, reference_acceptation: 'BC-7', date_acceptation: '2026-12-02' };
    expect(calculerStatut('commercial', 'commande_client', commande, commande)).toBe('commande_client');
    // … mais il recule si on efface une information qui était remplie
    expect(calculerStatut('commercial', 'attente_approbation', { ...ancien, numero_devis: null }, ancien)).toBe('attente_devis');
  });

  it('pièce du devis retirée : retour à « Attente devis »', () => {
    const avant = { ...demande, ...devis };
    expect(calculerStatut('commercial', 'attente_approbation', { ...avant, piece_devis: false }, avant)).toBe('attente_devis');
  });

  it('partenaire vide : le dossier reste à « Commande client »', () => {
    expect(calculerStatut('partenaire', 'commande_client', {})).toBe('commande_client');
    expect(calculerStatut('partenaire', 'commande_client', { reference_paiement: 'VIR-1', date_paiement: '2026-12-03' })).toBe(
      'paiement_fournisseur',
    );
  });

  it('section complète : un statut plus avancé est conservé', () => {
    expect(calculerStatut('commercial', 'transit_maritime', commercialComplet)).toBe('transit_maritime');
  });

  it('information effacée : le statut recule', () => {
    expect(calculerStatut('importation', 'en_entrepot', { connaissement: 'MSCU123', date_arrivee_port: '2026-12-20' })).toBe(
      'arrivee_port',
    );
    expect(calculerStatut('importation', 'arrivee_port', {})).toBe('mise_fob');
  });

  it('groupage : le connaissement n’est pas demandé pour le transit maritime', () => {
    expect(calculerStatut('importation', 'mise_fob', { mode_expedition: 'groupage', date_arrivee_port: '2026-12-20' })).toBe('arrivee_port');
    expect(calculerStatut('importation', 'mise_fob', { mode_expedition: 'conteneur_plein', date_arrivee_port: '2026-12-20' })).toBe('mise_fob');
  });

  it('livraison : toutes les informations d’importation', () => {
    const d = {
      connaissement: 'MSCU123',
      date_arrivee_port: '2026-12-20',
      date_dedouanement: '2026-12-22',
      date_entreposage: '2026-12-26',
      date_livraison: '2026-12-28',
    };
    expect(calculerStatut('importation', 'mise_fob', d)).toBe('livre');
  });

  it('livraison ou récupération : l’une des deux dates suffit', () => {
    const d = { connaissement: 'MSCU123', date_arrivee_port: '2026-12-20', date_dedouanement: '2026-12-22', date_entreposage: '2026-12-26' };
    expect(calculerStatut('importation', 'mise_fob', d)).toBe('en_entrepot');
    expect(calculerStatut('importation', 'mise_fob', { ...d, date_recuperation: '2026-12-29' })).toBe('livre');
    const avant = { ...d, date_livraison: '2026-12-28' };
    expect(calculerStatut('importation', 'livre', { ...d, date_recuperation: '2026-12-29' }, avant)).toBe('livre');
    expect(calculerStatut('importation', 'livre', d, avant)).toBe('en_entrepot');
  });
});

describe('grandes étapes', () => {
  it('coche verte quand le dernier statut de la section est atteint', () => {
    expect(sectionTerminee('commercial', 'approuve_client')).toBe(false);
    expect(sectionTerminee('commercial', 'commande_client')).toBe(true);
    expect(sectionTerminee('partenaire', 'mise_fob')).toBe(true);
    expect(sectionTerminee('importation', 'en_entrepot')).toBe(false);
  });

  it('une section ne s’ouvre que si la précédente est terminée', () => {
    expect(sectionOuverte('commercial', 'creation_dossier')).toBe(true);
    expect(sectionOuverte('partenaire', 'attente_approbation')).toBe(false);
    expect(sectionOuverte('partenaire', 'commande_client')).toBe(true);
    expect(sectionOuverte('importation', 'reception_marchandise')).toBe(false);
    expect(sectionOuverte('importation', 'mise_fob')).toBe(true);
  });
});

describe('perimetrePays', () => {
  it('un partenaire avec des pays est limité à ces pays', () => {
    expect(perimetrePays({ role: 'partenaire', pays_ids: [1, 3] })).toEqual([1, 3]);
  });

  it('un partenaire sans pays ne voit aucun dossier (fermé par défaut)', () => {
    expect(perimetrePays({ role: 'partenaire', pays_ids: [] })).toEqual([]);
  });

  it('les pays sont sans effet pour les autres rôles', () => {
    expect(perimetrePays({ role: 'commercial', pays_ids: [1] })).toBeNull();
    expect(perimetrePays({ role: 'admin', pays_ids: [2] })).toBeNull();
  });
});
