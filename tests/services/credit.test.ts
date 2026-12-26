import { describe, it, expect } from 'vitest';
import { handleCreditInfo } from '../../src/services/credit.js';

describe('credit service', () => {
  describe('handleCreditInfo', () => {
    it('returns Senegal credit info by default', () => {
      const result = handleCreditInfo();

      expect(result).toContain('Sénégal');
      expect(result).toContain('La Banque Agricole');
      expect(result).toContain('CMS');
      expect(result).toContain('PAMECAS');
      expect(result).toContain('titre indicatif');
    });

    it('returns Senegal credit info for SN', () => {
      const result = handleCreditInfo('SN');

      expect(result).toContain('Sénégal');
      expect(result).toContain('La Banque Agricole');
    });

    it('returns Guinea credit info for GN', () => {
      const result = handleCreditInfo('GN');

      expect(result).toContain('Guinée');
      expect(result).toContain('Crédit Rural de Guinée');
      expect(result).toContain('PRIDE Finance');
      expect(result).toContain('Yètè Mali');
    });

    it('returns Ivory Coast credit info for CI', () => {
      const result = handleCreditInfo('CI');

      expect(result).toContain('Côte d\'Ivoire');
      expect(result).toContain('COOPEC');
      expect(result).toContain('Advans');
      expect(result).toContain('Baobab');
    });

    it('includes disclaimer for all countries', () => {
      for (const code of ['SN', 'GN', 'CI'] as const) {
        const result = handleCreditInfo(code);
        expect(result).toContain('titre indicatif');
      }
    });
  });
});
