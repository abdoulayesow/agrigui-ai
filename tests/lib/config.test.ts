import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getConfig, resetConfigCache } from '../../src/lib/config.js';

describe('getConfig', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetConfigCache();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetConfigCache();
  });

  it('throws when required env vars are missing', () => {
    process.env = {};
    expect(() => getConfig()).toThrow('Missing or invalid environment variables');
  });

  it('parses valid environment', () => {
    process.env = {
      ...originalEnv,
      DATABASE_URL: 'postgresql://localhost/test',
      WHATSAPP_TOKEN: 'wa_token',
      WHATSAPP_VERIFY_TOKEN: 'verify_token',
      WHATSAPP_PHONE_NUMBER_ID: '123456',
      CLAUDE_API_KEY: 'sk-ant-test',
      ADMIN_API_KEY: 'admin_key',
      WHATSAPP_APP_SECRET: 'test_app_secret',
      PORT: '4000',
    };
    const config = getConfig();
    expect(config.PORT).toBe(4000);
    expect(config.DATABASE_URL).toBe('postgresql://localhost/test');
  });

  it.each(['ADMIN_API_KEY', 'WHATSAPP_APP_SECRET'])('refuses an empty %s, as .env.example ships it', (name) => {
    process.env = {
      DATABASE_URL: 'postgresql://localhost/test',
      WHATSAPP_TOKEN: 'wa_token',
      WHATSAPP_VERIFY_TOKEN: 'verify_token',
      WHATSAPP_PHONE_NUMBER_ID: '123456',
      CLAUDE_API_KEY: 'sk-ant-test',
      ADMIN_API_KEY: 'admin_key',
      WHATSAPP_APP_SECRET: 'test_app_secret',
      [name]: '',
    };
    expect(() => getConfig()).toThrow(name);
  });

  it('defaults PORT to 3000', () => {
    process.env = {
      ...originalEnv,
      DATABASE_URL: 'postgresql://localhost/test',
      WHATSAPP_TOKEN: 'wa_token',
      WHATSAPP_VERIFY_TOKEN: 'verify_token',
      WHATSAPP_PHONE_NUMBER_ID: '123456',
      CLAUDE_API_KEY: 'sk-ant-test',
      ADMIN_API_KEY: 'admin_key',
      WHATSAPP_APP_SECRET: 'test_app_secret',
    };
    const config = getConfig();
    expect(config.PORT).toBe(3000);
  });

  it('caches config on second call', () => {
    process.env = {
      ...originalEnv,
      DATABASE_URL: 'postgresql://localhost/test',
      WHATSAPP_TOKEN: 'wa_token',
      WHATSAPP_VERIFY_TOKEN: 'verify_token',
      WHATSAPP_PHONE_NUMBER_ID: '123456',
      CLAUDE_API_KEY: 'sk-ant-test',
      ADMIN_API_KEY: 'admin_key',
      WHATSAPP_APP_SECRET: 'test_app_secret',
    };
    const config1 = getConfig();
    const config2 = getConfig();
    expect(config1).toBe(config2);
  });
});
