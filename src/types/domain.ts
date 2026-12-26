export const SENEGAL_REGIONS = [
  'Dakar',
  'Diourbel',
  'Fatick',
  'Kaffrine',
  'Kaolack',
  'Kédougou',
  'Kolda',
  'Louga',
  'Matam',
  'Saint-Louis',
  'Sédhiou',
  'Tambacounda',
  'Thiès',
  'Ziguinchor',
] as const;

/** @deprecated Use getCountryRegions(countryCode) from country-config instead */
export type Region = string;

export type CountryCode = 'SN' | 'GN' | 'CI';

export type UserRole = 'farmer' | 'supplier' | 'agent' | 'admin';

export type CropCategory =
  | 'cereal'
  | 'legume'
  | 'vegetable'
  | 'fruit'
  | 'cash_crop'
  | 'oilseed'
  | 'tuber';

export type SeasonalPeriod =
  | 'land_preparation'
  | 'planting'
  | 'growing'
  | 'harvest'
  | 'dry_season_farming'
  | 'hot_dry_season';

export interface SeasonalInfo {
  period: SeasonalPeriod;
  label: string;
  months: number[];
  description: string;
}

export interface CountryConfig {
  code: CountryCode;
  nameFr: string;
  currency: string;
  currencyCode: string;
  phonePrefix: string;
  regions: string[];
  zones: Record<string, string[]>;
  regionCrops: Record<string, string[]>;
  regionCentroids: Record<string, [number, number]>;
  seasonalCalendar: SeasonalInfo[];
  extensionService: string;
  creditInfo: string;
  insuranceInfo: string;
}
