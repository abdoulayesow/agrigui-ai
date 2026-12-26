import { getCountryConfig } from '../lib/country-config.js';
import type { CountryCode } from '../types/domain.js';

export function handleInsuranceInfo(countryCode: CountryCode = 'SN'): string {
  const config = getCountryConfig(countryCode);
  return config.insuranceInfo;
}
