import type { CountryCode, CountryConfig, SeasonalInfo } from '../types/domain.js';
import { senegalConfig } from './country-config/senegal.js';
import { guineaConfig } from './country-config/guinea.js';
import { ivoryCoastConfig } from './country-config/ivory-coast.js';

const COUNTRY_REGISTRY: Record<CountryCode, CountryConfig> = {
  SN: senegalConfig,
  GN: guineaConfig,
  CI: ivoryCoastConfig,
};

const PHONE_PREFIX_MAP: Record<string, CountryCode> = {
  '+221': 'SN',
  '+224': 'GN',
  '+225': 'CI',
};

export function toCountryCode(value: string): CountryCode {
  if (value === 'SN' || value === 'GN' || value === 'CI') return value;
  console.error(`Invalid country code "${value}", falling back to SN`);
  return 'SN';
}

export function getCountryConfig(code: CountryCode): CountryConfig {
  return COUNTRY_REGISTRY[code];
}

export function detectCountryFromPhone(phone: string): CountryCode | null {
  const cleaned = phone.replace(/\s/g, '');
  for (const [prefix, code] of Object.entries(PHONE_PREFIX_MAP)) {
    if (cleaned.startsWith(prefix)) {
      return code;
    }
  }
  // Also try without '+' — raw digits
  const digits = cleaned.replace(/\D/g, '');
  if (digits.startsWith('221')) return 'SN';
  if (digits.startsWith('224')) return 'GN';
  if (digits.startsWith('225')) return 'CI';
  return null;
}

export function getCountryRegions(code: CountryCode): string[] {
  return COUNTRY_REGISTRY[code].regions;
}

export function getRegionCrops(code: CountryCode, region: string): string[] {
  return COUNTRY_REGISTRY[code].regionCrops[region] ?? [];
}

export function getRegionCentroids(code: CountryCode): Record<string, [number, number]> {
  return COUNTRY_REGISTRY[code].regionCentroids;
}

export function getCurrentSeasonForCountry(code: CountryCode): SeasonalInfo {
  const config = COUNTRY_REGISTRY[code];
  const month = new Date().getMonth() + 1;
  const season = config.seasonalCalendar.find((s) => s.months.includes(month));
  return season ?? config.seasonalCalendar[config.seasonalCalendar.length - 1];
}

export function getAllCountryCodes(): CountryCode[] {
  return Object.keys(COUNTRY_REGISTRY) as CountryCode[];
}
