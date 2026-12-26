import { describe, it, expect } from 'vitest';
import {
  SENEGAL_REGIONS,
  REGION_CROPS,
  CROP_CATEGORIES,
  getCurrentSeason,
  SEASONAL_CALENDAR,
} from '../../src/lib/constants.js';

describe('SENEGAL_REGIONS', () => {
  it('has 14 regions', () => {
    expect(SENEGAL_REGIONS).toHaveLength(14);
  });

  it('includes key regions', () => {
    expect(SENEGAL_REGIONS).toContain('Dakar');
    expect(SENEGAL_REGIONS).toContain('Kaolack');
    expect(SENEGAL_REGIONS).toContain('Saint-Louis');
    expect(SENEGAL_REGIONS).toContain('Ziguinchor');
  });
});

describe('REGION_CROPS', () => {
  it('has crops for every region', () => {
    for (const region of SENEGAL_REGIONS) {
      expect(REGION_CROPS[region]).toBeDefined();
      expect(REGION_CROPS[region].length).toBeGreaterThan(0);
    }
  });

  it('maps Kaolack to groundnut basin crops', () => {
    expect(REGION_CROPS['Kaolack']).toContain('arachide');
    expect(REGION_CROPS['Kaolack']).toContain('mil');
  });

  it('maps Saint-Louis to river valley crops', () => {
    expect(REGION_CROPS['Saint-Louis']).toContain('riz');
    expect(REGION_CROPS['Saint-Louis']).toContain('tomate');
  });
});

describe('CROP_CATEGORIES', () => {
  it('categorizes cereals', () => {
    expect(CROP_CATEGORIES['riz']).toBe('cereal');
    expect(CROP_CATEGORIES['mil']).toBe('cereal');
  });

  it('categorizes vegetables', () => {
    expect(CROP_CATEGORIES['tomate']).toBe('vegetable');
    expect(CROP_CATEGORIES['oignon']).toBe('vegetable');
  });
});

describe('getCurrentSeason', () => {
  it('returns a valid seasonal info for default (SN)', () => {
    const season = getCurrentSeason();
    expect(season).toBeDefined();
    expect(season.period).toBeDefined();
    expect(season.label).toBeDefined();
    expect(season.description).toBeDefined();
  });

  it('returns a valid seasonal info for Guinea', () => {
    const season = getCurrentSeason('GN');
    expect(season).toBeDefined();
    expect(season.period).toBeDefined();
  });

  it('returns a valid seasonal info for Ivory Coast', () => {
    const season = getCurrentSeason('CI');
    expect(season).toBeDefined();
    expect(season.period).toBeDefined();
  });
});

describe('SEASONAL_CALENDAR', () => {
  it('covers all 12 months', () => {
    const allMonths = new Set<number>();
    for (const season of SEASONAL_CALENDAR) {
      for (const month of season.months) {
        allMonths.add(month);
      }
    }
    for (let m = 1; m <= 12; m++) {
      expect(allMonths.has(m)).toBe(true);
    }
  });
});
