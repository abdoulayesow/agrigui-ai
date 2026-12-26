import { describe, it, expect } from 'vitest';
import { looksLikeDiagnosis } from '../../src/services/conversation.js';

describe('looksLikeDiagnosis', () => {
  describe('specific keywords (always trigger)', () => {
    it('returns true for response mentioning fongicide', () => {
      expect(looksLikeDiagnosis('Appliquez un fongicide à base de cuivre.')).toBe(true);
    });

    it('returns true for response mentioning cercosporiose', () => {
      expect(looksLikeDiagnosis('Les taches sont typiques de la cercosporiose.')).toBe(true);
    });

    it('returns true for response mentioning mildiou', () => {
      expect(looksLikeDiagnosis('Il s\'agit probablement du mildiou.')).toBe(true);
    });

    it('returns true for response mentioning insecticide', () => {
      expect(looksLikeDiagnosis('Utilisez un insecticide biologique.')).toBe(true);
    });

    it('returns true for response mentioning chenille', () => {
      expect(looksLikeDiagnosis('On observe des chenilles sur les feuilles.')).toBe(true);
    });

    it('returns true for short text with specific keyword', () => {
      expect(looksLikeDiagnosis('Pourriture des racines détectée.')).toBe(true);
    });
  });

  describe('general keywords (need length + multiple matches)', () => {
    it('returns false for short greeting mentioning maladies', () => {
      const greeting = 'Bonjour ! Je suis votre assistant agricole. Je peux vous aider avec : ' +
        '🌾 Conseils agricoles, 🔍 Identification de maladies, 💰 Prix du marché.';
      expect(looksLikeDiagnosis(greeting)).toBe(false);
    });

    it('returns false for short text with one general keyword', () => {
      expect(looksLikeDiagnosis('Votre culture montre des symptômes inhabituels.')).toBe(false);
    });

    it('returns false for long text with only one general keyword', () => {
      const longText = 'word '.repeat(85) + 'maladie détectée sur votre parcelle.';
      expect(looksLikeDiagnosis(longText)).toBe(false);
    });

    it('returns false for long advisory with only 2 general keywords', () => {
      const longDiagnosis = 'word '.repeat(80) +
        'La maladie observée nécessite un traitement rapide. ' +
        'Voici les étapes recommandées pour protéger votre culture.';
      expect(looksLikeDiagnosis(longDiagnosis)).toBe(false);
    });

    it('returns true for long advisory with 3 general keywords', () => {
      const longDiagnosis = 'word '.repeat(80) +
        'Les symptômes de cette maladie incluent une carence visible.';
      expect(looksLikeDiagnosis(longDiagnosis)).toBe(true);
    });
  });

  describe('mixed keywords', () => {
    it('returns true when specific keyword present even in short text', () => {
      expect(looksLikeDiagnosis('Infection fongique détectée.')).toBe(true);
    });

    it('returns false for text with no diagnosis keywords', () => {
      expect(looksLikeDiagnosis('Le prix du riz est de 350 CFA/kg à Kaolack.')).toBe(false);
    });

    it('returns false for empty text', () => {
      expect(looksLikeDiagnosis('')).toBe(false);
    });
  });
});
