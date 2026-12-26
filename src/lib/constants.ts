import type { SeasonalInfo, CropCategory, CountryCode } from '../types/domain.js';
import { getCountryConfig, getCurrentSeasonForCountry } from './country-config.js';

const snConfig = getCountryConfig('SN');

export const SENEGAL_REGIONS: readonly string[] = snConfig.regions;

export const REGION_CROPS: Record<string, string[]> = snConfig.regionCrops;

export const CROP_CATEGORIES: Record<string, CropCategory> = {
  'riz': 'cereal',
  'mil': 'cereal',
  'maïs': 'cereal',
  'sorgho': 'cereal',
  'fonio': 'cereal',
  'arachide': 'oilseed',
  'niébé': 'legume',
  'tomate': 'vegetable',
  'oignon': 'vegetable',
  'piment': 'vegetable',
  'gombo': 'vegetable',
  'laitue': 'vegetable',
  'chou': 'vegetable',
  'patate douce': 'tuber',
  'coton': 'cash_crop',
  'canne à sucre': 'cash_crop',
  'gomme arabique': 'cash_crop',
  'anacarde': 'fruit',
  'mangue': 'fruit',
  'pastèque': 'fruit',
  'palmier à huile': 'oilseed',
  // Guinea / Ivory Coast additions
  'manioc': 'tuber',
  'igname': 'tuber',
  'banane': 'fruit',
  'banane plantain': 'fruit',
  'ananas': 'fruit',
  'agrumes': 'fruit',
  'pomme de terre': 'tuber',
  'café': 'cash_crop',
  'cacao': 'cash_crop',
  'hévéa': 'cash_crop',
};

export const SEASONAL_CALENDAR: SeasonalInfo[] = snConfig.seasonalCalendar;

export function getCurrentSeason(countryCode: CountryCode = 'SN'): SeasonalInfo {
  return getCurrentSeasonForCountry(countryCode);
}

export const DEMO_KEYWORDS = ['demo', 'essai', '/demo'];

export interface DemoPersona {
  id: string;
  name: string;
  countryCode: CountryCode;
  regionName: string;
  crops: string[];
  buttonTitle: string;
}

export const DEMO_PERSONAS: DemoPersona[] = [
  {
    id: 'demo_mamadou',
    name: 'Mamadou',
    countryCode: 'GN',
    regionName: 'Kindia',
    crops: ['banane', 'mangue', 'ananas'],
    buttonTitle: 'Mamadou (Kindia)',
  },
  {
    id: 'demo_aissatou',
    name: 'Aissatou',
    countryCode: 'GN',
    regionName: 'Kankan',
    crops: ['riz', 'maïs', 'arachide'],
    buttonTitle: 'Aissatou (Kankan)',
  },
];

export const FOLLOW_UP_DELAY_DAYS = 7;
// A follow-up later than this is dropped: the question would no longer make sense.
export const FOLLOW_UP_MAX_LATE_DAYS = 7;
export const DIAGNOSIS_DEDUP_HOURS = 1;

export const MAX_MESSAGE_WORDS = 350;
export const MAX_CONVERSATION_MESSAGES = 5;
export const CLAUDE_TIMEOUT_MS = 30_000;
export const PHOTO_ANALYSIS_TIMEOUT_MS = 30_000;
export const CLAUDE_MAX_RETRIES = 1;
export const WHATSAPP_MAX_RETRIES = 2;
export const CONTEXT_EXPIRY_HOURS = 24;
export const MULTI_PHOTO_WINDOW_MS = 60_000;
export const MAX_COMPARISON_PHOTOS = 3;
export const ERROR_RATE_WINDOW_MS = 5 * 60 * 1000;
export const ERROR_RATE_THRESHOLD = 0.10;

// Shared phones: a family's profiles must fit one WhatsApp list (max 10 rows).
export const MAX_PROFILES_PER_ACCOUNT = 5;
export const WHATSAPP_LIST_MAX_ROWS = 10;

export const BOT_NAME_VARIANTS = ['agri\'gui', 'agrigui', 'agri gui'];

// Rate limiting
export const RATE_LIMIT_MAX_MESSAGES = 30;
export const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;       // 5 min
// All marketplace requests together, per window.
export const MARKETPLACE_GLOBAL_MAX_REQUESTS = 300;
// Contact clicks saved per UTC day, in total and per client address. Later clicks
// still redirect, unrecorded. Each saved click can wake the database for about
// five minutes, so the total bounds what strangers can cost us in a day.
export const MARKETPLACE_MAX_CLICKS_SAVED_PER_DAY = 20;
export const MARKETPLACE_MAX_CLICKS_SAVED_PER_ADDRESS = 3;
// Wrong admin keys allowed per client address, per window.
export const ADMIN_MAX_FAILED_ATTEMPTS = 10;
// How long unauthenticated routes reuse what they read from the database. Every
// query keeps the free Neon compute awake, so strangers must not cause them.
export const PUBLIC_CACHE_TTL_MS = 6 * 60 * 60 * 1000;    // 6 h
export const CACHE_LOAD_TIMEOUT_MS = 15 * 1000;           // long enough for Neon to wake
export const CACHE_RETRY_DELAY_MS = 30 * 1000;            // after a failed load
// Numbers without access may use the database in this many time slots per UTC day,
// each and all together. Neon stops five minutes after the last query, so a slot
// keeps it awake for ten minutes at most, and the total for six hours a day.
// A sign-up takes eight messages, so the limit per number leaves room for slow answers.
export const APPLICANT_SLOT_MS = 5 * 60 * 1000;           // 5 min
export const MAX_SLOTS_PER_APPLICANT_PER_DAY = 16;
export const MAX_APPLICANT_SLOTS_PER_DAY = 36;
export const RATE_LIMIT_CLEANUP_INTERVAL_MS = 60 * 1000;  // 1 min
export const RATE_LIMIT_STALE_MS = 10 * 60 * 1000;        // 10 min

// Weather API
export const WEATHER_API_TIMEOUT_MS = 10_000;
export const OPEN_METEO_BASE_URL = 'https://api.open-meteo.com/v1/forecast';
export const WEATHER_CB_WINDOW_SIZE = 10;
export const WEATHER_CB_FAILURE_THRESHOLD = 3;
export const WEATHER_CB_RECOVERY_MS = 60_000;

// Circuit breaker
export const CIRCUIT_BREAKER_WINDOW_SIZE = 10;
export const CIRCUIT_BREAKER_FAILURE_THRESHOLD = 5;   // consecutive failures to trip
export const CIRCUIT_BREAKER_FAILURE_RATE = 0.5;      // 50% in window
export const CIRCUIT_BREAKER_RECOVERY_MS = 60 * 1000; // 60s before half-open

// Inbound message hygiene
export const MAX_INBOUND_TEXT_LENGTH = 4096;          // WhatsApp's own limit — a real message is never cut
export const MAX_INBOUND_SHORT_TEXT_LENGTH = 100;     // contact names, button/list titles
export const MESSAGE_DEDUP_TTL_MS = 60 * 60 * 1000;   // Meta redelivers for well under an hour
export const MESSAGE_DEDUP_MAX_ENTRIES = 10_000;

// Public contact address, shown on the contact and privacy pages.
export const CONTACT_EMAIL = 'abdoulaye.sow@improve-so.app';

// User lock
export const USER_LOCK_TIMEOUT_MS = 90_000; // above max Claude timeout (60s with retry)

// Context summarization
export const CONTEXT_SUMMARY_MAX_TOKENS = 150;

// Production WhatsApp display number (Guinea) — single source of truth for wa.me links.
export const BUSINESS_WHATSAPP_NUMBER = '224623098676';

// Severe weather alerts
export const SEVERE_RAIN_MM = 80;
export const SEVERE_HEAT_C = 42;
export const SEVERE_WIND_KMH = 60;
export const WEATHER_ALERT_COOLDOWN_HOURS = 24;
