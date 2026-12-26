import { getCountryConfig } from '../lib/country-config.js';
import type { CountryCode } from '../types/domain.js';

export function handleCreditInfo(countryCode: CountryCode = 'SN'): string {
  const config = getCountryConfig(countryCode);
  return config.creditInfo;
}
