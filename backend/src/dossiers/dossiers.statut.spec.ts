import { calculerStatut, perimetrePays, sectionOuverte, sectionTerminee } from './dossiers.statut.js';

const commercialComplet = { numero_devis: 'D-12', date_devis: '2026-12-01', reference_acceptation: 'BC-7', date_acceptation: '2026-12-02' };

describe('calculerStatut', () => {
  it('commercial : création, puis quotation, puis commande client quand les informations sont remplies', () => {
    expect(calculerStatut('commercial', 'creation_dossier', {})).toBe('creation_dossier');
    expect(calculerStatut('commercial', 'creation_dossier', { numero_devis: 'D-12' })).toBe('creation_dossier');
    expect(calculerStatut('commercial', 'creation_dossier', { numero_devis: 'D-12', date_devis: '2026-12-01' })).toBe('quotation');
    expect(calculerStatut('commercial', 'creation_dossier', commercialComplet)).toBe('commande_client');
  });

  it('les statuts se valident dans l’ordre : pas de commande sans quotation', () => {
    expect(calculerStatut('commercial', 'creation_dossier', { reference_acceptation: 'BC-7', date_acceptation: '2026-12-02' })).toBe(
      'creation_dossier',
    );
  });

  it('une chaîne vide ne compte pas comme remplie', () => {
    expect(calculerStatut('commercial', 'creation_dossier', { numero_devis: '  ', date_devis: '2026-12-01' })).toBe('creation_dossier');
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
});

describe('grandes étapes', () => {
  it('coche verte quand le dernier statut de la section est atteint', () => {
    expect(sectionTerminee('commercial', 'quotation')).toBe(false);
    expect(sectionTerminee('commercial', 'commande_client')).toBe(true);
    expect(sectionTerminee('partenaire', 'mise_fob')).toBe(true);
    expect(sectionTerminee('importation', 'en_entrepot')).toBe(false);
  });

  it('une section ne s’ouvre que si la précédente est terminée', () => {
    expect(sectionOuverte('commercial', 'creation_dossier')).toBe(true);
    expect(sectionOuverte('partenaire', 'quotation')).toBe(false);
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
