import { describe, it, expect } from 'vitest';
import { handleInsuranceInfo } from '../../src/services/insurance.js';

describe('insurance service', () => {
  describe('handleInsuranceInfo', () => {
    it('returns Senegal insurance info by default', () => {
      const result = handleInsuranceInfo();

      expect(result).toContain('Sénégal');
      expect(result).toContain('CNAAS');
      expect(result).toContain('titre indicatif');
    });

    it('returns Senegal insurance info for SN', () => {
      const result = handleInsuranceInfo('SN');

      expect(result).toContain('Sénégal');
      expect(result).toContain('CNAAS');
    });

    it('returns Guinea insurance info for GN', () => {
      const result = handleInsuranceInfo('GN');

      expect(result).toContain('Guinée');
      expect(result).toContain('Mutuelles agricoles');
    });

    it('returns Ivory Coast insurance info for CI', () => {
      const result = handleInsuranceInfo('CI');

      expect(result).toContain('Côte d\'Ivoire');
      expect(result).toContain('Conseil du Café-Cacao');
    });

    it('includes disclaimer for all countries', () => {
      for (const code of ['SN', 'GN', 'CI'] as const) {
        const result = handleInsuranceInfo(code);
        expect(result).toContain('titre indicatif');
      }
    });
  });
});
