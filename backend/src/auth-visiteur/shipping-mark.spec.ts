import { describe, expect, it } from 'vitest';
import { nomShippingMark, premierLibre, shippingMark } from './shipping-mark.js';

describe('shipping mark', () => {
  it('a le format NOM-QCM', () => {
    expect(shippingMark('Koto')).toBe('KOTO-QCM');
    expect(shippingMark('Rakoto', 2)).toBe('RAKOTO2-QCM');
  });

  it('met le nom en majuscules, sans accents, espaces ni ponctuation', () => {
    expect(nomShippingMark('  Rakotô ')).toBe('RAKOTO');
    expect(nomShippingMark('Andria-Rasoa')).toBe('ANDRIARASOA');
    expect(nomShippingMark('Hérité Ñoël')).toBe('HERITENOEL');
  });

  it('limite la longueur du nom et remplace un nom vide', () => {
    expect(nomShippingMark('Ratsimbazafimahefa Andriamanalina')).toHaveLength(16);
    expect(nomShippingMark('—')).toBe('CLIENT');
  });

  it('ajoute un numéro quand le nom est déjà pris', () => {
    expect(premierLibre('Koto', [])).toBe('KOTO-QCM');
    expect(premierLibre('Koto', ['KOTO-QCM'])).toBe('KOTO2-QCM');
    expect(premierLibre('Kotô', ['KOTO-QCM', 'KOTO2-QCM', 'KOTO4-QCM'])).toBe('KOTO3-QCM');
  });
});
