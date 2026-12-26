import { describe, it, expect } from 'vitest';
import {
  getCountryConfig,
  detectCountryFromPhone,
  getCountryRegions,
  getRegionCrops,
  getCurrentSeasonForCountry,
  getAllCountryCodes,
} from '../../src/lib/country-config.js';

describe('country-config', () => {
  describe('getCountryConfig', () => {
    it('returns Senegal config for SN', () => {
      const config = getCountryConfig('SN');
      expect(config.code).toBe('SN');
      expect(config.nameFr).toBe('Sénégal');
      expect(config.currencyCode).toBe('XOF');
      expect(config.phonePrefix).toBe('+221');
      expect(config.extensionService).toBe('ANCAR');
    });

    it('returns Guinea config for GN', () => {
      const config = getCountryConfig('GN');
      expect(config.code).toBe('GN');
      expect(config.nameFr).toBe('Guinée');
      expect(config.currencyCode).toBe('GNF');
      expect(config.phonePrefix).toBe('+224');
      expect(config.extensionService).toBe('DNA');
    });

    it('returns Ivory Coast config for CI', () => {
      const config = getCountryConfig('CI');
      expect(config.code).toBe('CI');
      expect(config.nameFr).toContain('Ivoire');
      expect(config.currencyCode).toBe('XOF');
      expect(config.phonePrefix).toBe('+225');
      expect(config.extensionService).toBe('ANADER');
    });
  });

  describe('detectCountryFromPhone', () => {
    it('detects Senegal from +221', () => {
      expect(detectCountryFromPhone('+221771234567')).toBe('SN');
    });

    it('detects Guinea from +224', () => {
      expect(detectCountryFromPhone('+224621000101')).toBe('GN');
    });

    it('detects Ivory Coast from +225', () => {
      expect(detectCountryFromPhone('+2250101000101')).toBe('CI');
    });

    it('detects from raw digits without +', () => {
      expect(detectCountryFromPhone('221771234567')).toBe('SN');
      expect(detectCountryFromPhone('224621000101')).toBe('GN');
      expect(detectCountryFromPhone('2250101000101')).toBe('CI');
    });

    it('returns null for unknown prefix', () => {
      expect(detectCountryFromPhone('+33612345678')).toBeNull();
      expect(detectCountryFromPhone('+1234567890')).toBeNull();
    });
  });

  describe('getCountryRegions', () => {
    it('returns 14 regions for Senegal', () => {
      const regions = getCountryRegions('SN');
      expect(regions).toHaveLength(14);
      expect(regions).toContain('Dakar');
      expect(regions).toContain('Kaolack');
    });

    it('returns 33 prefectures for Guinea', () => {
      const regions = getCountryRegions('GN');
      expect(regions).toHaveLength(33);
      expect(regions).toContain('Conakry');
      expect(regions).toContain('Nzérékoré');
    });

    it('returns 20 regions for Ivory Coast', () => {
      const regions = getCountryRegions('CI');
      expect(regions).toHaveLength(20);
      expect(regions).toContain('Abidjan');
      expect(regions).toContain('Yamoussoukro');
    });
  });

  describe('getRegionCrops', () => {
    it('returns crops for Senegal region', () => {
      const crops = getRegionCrops('SN', 'Kaolack');
      expect(crops).toContain('arachide');
      expect(crops).toContain('mil');
    });

    it('returns crops for Guinea region', () => {
      const crops = getRegionCrops('GN', 'Kindia');
      expect(crops).toContain('banane');
      expect(crops).toContain('mangue');
    });

    it('returns crops for Ivory Coast region', () => {
      const crops = getRegionCrops('CI', 'San-Pédro');
      expect(crops).toContain('cacao');
      expect(crops).toContain('café');
    });

    it('returns empty array for unknown region', () => {
      expect(getRegionCrops('SN', 'NonExistent')).toEqual([]);
    });
  });

  describe('getCurrentSeasonForCountry', () => {
    it('returns valid seasonal info for each country', () => {
      for (const code of getAllCountryCodes()) {
        const season = getCurrentSeasonForCountry(code);
        expect(season).toBeDefined();
        expect(season.period).toBeDefined();
        expect(season.label).toBeDefined();
        expect(season.description).toBeDefined();
        expect(season.months.length).toBeGreaterThan(0);
      }
    });
  });

  describe('zones coverage', () => {
    it('each country zones cover all its regions', () => {
      for (const code of getAllCountryCodes()) {
        const config = getCountryConfig(code);
        const allZoneRegions = Object.values(config.zones).flat();
        for (const region of config.regions) {
          expect(allZoneRegions).toContain(region);
        }
      }
    });
  });

  describe('seasonal calendar coverage', () => {
    it('each country calendar covers all 12 months', () => {
      for (const code of getAllCountryCodes()) {
        const config = getCountryConfig(code);
        const allMonths = new Set<number>();
        for (const season of config.seasonalCalendar) {
          for (const month of season.months) {
            allMonths.add(month);
          }
        }
        for (let m = 1; m <= 12; m++) {
          expect(allMonths.has(m), `Country ${code} missing month ${m}`).toBe(true);
        }
      }
    });
  });

  describe('getAllCountryCodes', () => {
    it('returns SN, GN, CI', () => {
      const codes = getAllCountryCodes();
      expect(codes).toHaveLength(3);
      expect(codes).toContain('SN');
      expect(codes).toContain('GN');
      expect(codes).toContain('CI');
    });
  });
});
