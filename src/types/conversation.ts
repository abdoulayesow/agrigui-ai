import type { Region, UserRole, CropCategory, CountryCode } from './domain.js';

export type OnboardingState =
  | 'NEW'
  | 'COUNTRY_SET'
  | 'LOCATION_SET'
  | 'CROPS_SET'
  | 'ACTIVE';

export type ConversationState =
  | 'idle'
  | 'onboarding'
  | 'advisory'
  | 'photo_analysis'
  | 'market_price'
  | 'supplier_lookup';

export type MessageRole = 'user' | 'assistant';

export interface UserContext {
  phoneNumber: string;
  displayName?: string;
  role: UserRole;
  language: string;
  onboardingState: OnboardingState;
  countryCode?: CountryCode;
  region?: Region;
  crops: Array<{
    name: string;
    category: CropCategory;
  }>;
}

export interface ConversationContext {
  conversationId: string;
  state: ConversationState;
  contextSummary?: string;
  recentMessages: Array<{
    role: MessageRole;
    content: string;
  }>;
}
