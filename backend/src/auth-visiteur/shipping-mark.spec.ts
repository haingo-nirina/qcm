import { describe, expect, it } from 'vitest';
import { erreurShippingMark, normaliserShippingMark } from './shipping-mark.js';

describe('shipping mark', () => {
  it('met la saisie en majuscules, sans accents, avec des tirets simples', () => {
    expect(normaliserShippingMark('  rakoto jean - qcm ')).toBe('RAKOTO-JEAN-QCM');
    expect(normaliserShippingMark('Rakotô.J_QCM')).toBe('RAKOTO-J-QCM');
    expect(normaliserShippingMark('--koto2--qcm--')).toBe('KOTO2-QCM');
  });

  it('accepte lettres, chiffres et tirets', () => {
    expect(erreurShippingMark('RAKOTO-JEAN-QCM')).toBeNull();
    expect(erreurShippingMark('RJ2-QCM')).toBeNull();
  });

  it('refuse une marque trop courte, trop longue ou avec d’autres caractères', () => {
    expect(erreurShippingMark('R')).toMatch(/au moins 2/);
    expect(erreurShippingMark('A'.repeat(31))).toMatch(/30 caractères/);
    expect(erreurShippingMark('RAKOTO&FILS')).toMatch(/lettres, des chiffres/);
  });
});
