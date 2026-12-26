import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockCBExecute } = vi.hoisted(() => ({
  mockCBExecute: vi.fn((fn: () => Promise<unknown>) => fn()),
}));

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    profile: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    allowedPhone: {
      // Every phone has access unless a test says otherwise.
      findMany: vi.fn(({ where }: { where: { phoneNumber: { in: string[] } } }) =>
        Promise.resolve(where.phoneNumber.in.map((phoneNumber) => ({ phoneNumber })))),
    },
  },
}));

vi.mock('../../src/services/whatsapp.js', () => ({
  sendMessage: vi.fn(),
}));

vi.mock('../../src/services/weather.js', () => ({
  fetchWeatherData: vi.fn(),
  weatherCircuitBreaker: {
    execute: mockCBExecute,
    reset: vi.fn(),
  },
}));

vi.mock('../../src/lib/circuit-breaker.js', () => ({
  CircuitBreakerOpenError: class CircuitBreakerOpenError extends Error {
    constructor() { super('Circuit breaker open'); this.name = 'CircuitBreakerOpenError'; }
  },
}));

vi.mock('../../src/lib/country-config.js', () => ({
  getRegionCentroids: vi.fn(),
  getAllCountryCodes: vi.fn(() => ['SN', 'GN', 'CI']),
  toCountryCode: vi.fn((v: string) => v),
  getCountryConfig: vi.fn(() => ({
    regions: [],
    regionCrops: {},
    seasonalCalendar: [],
  })),
  getCurrentSeasonForCountry: vi.fn(() => ({
    period: 'growing',
    label: 'Croissance',
    months: [7, 8, 9],
    description: 'Saison de croissance',
  })),
}));

import { prisma } from '../../src/lib/prisma.js';
import { sendMessage } from '../../src/services/whatsapp.js';
import { fetchWeatherData } from '../../src/services/weather.js';
import { getRegionCentroids } from '../../src/lib/country-config.js';
import {
  detectSevereConditions,
  buildSevereWeatherAlert,
  checkSevereWeatherAlerts,
  _resetWeatherAlertRunning,
} from '../../src/services/weather-alert.js';
import type { OpenMeteoResponse } from '../../src/services/weather.js';

const mockPrisma = vi.mocked(prisma);
const mockSendMessage = vi.mocked(sendMessage);
const mockFetchWeather = vi.mocked(fetchWeatherData);
const mockGetCentroids = vi.mocked(getRegionCentroids);

const normalWeather: OpenMeteoResponse = {
  current: { temperature_2m: 30, precipitation: 2, weather_code: 1, wind_speed_10m: 15 },
  daily: {
    time: ['2026-03-27', '2026-03-28', '2026-03-29'],
    temperature_2m_max: [32, 33, 31],
    temperature_2m_min: [22, 23, 21],
    precipitation_sum: [5, 10, 3],
  },
};

const severeRainWeather: OpenMeteoResponse = {
  current: { temperature_2m: 26, precipitation: 40, weather_code: 65, wind_speed_10m: 20 },
  daily: {
    time: ['2026-03-27', '2026-03-28', '2026-03-29'],
    temperature_2m_max: [28, 27, 29],
    temperature_2m_min: [22, 21, 22],
    precipitation_sum: [40, 95, 20],
  },
};

const severeHeatWeather: OpenMeteoResponse = {
  current: { temperature_2m: 40, precipitation: 0, weather_code: 0, wind_speed_10m: 10 },
  daily: {
    time: ['2026-03-27', '2026-03-28'],
    temperature_2m_max: [41, 44],
    temperature_2m_min: [28, 30],
    precipitation_sum: [0, 0],
  },
};

const severeWindWeather: OpenMeteoResponse = {
  current: { temperature_2m: 30, precipitation: 0, weather_code: 1, wind_speed_10m: 65 },
  daily: {
    time: ['2026-03-27', '2026-03-28'],
    temperature_2m_max: [32, 33],
    temperature_2m_min: [22, 23],
    precipitation_sum: [0, 5],
  },
};

describe('weather-alert service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    _resetWeatherAlertRunning();
    // Restore circuit breaker passthrough after restoreAllMocks
    mockCBExecute.mockImplementation((fn: () => Promise<unknown>) => fn());
  });

  describe('detectSevereConditions', () => {
    it('returns empty for normal weather', () => {
      const conditions = detectSevereConditions(normalWeather);
      expect(conditions).toHaveLength(0);
    });

    it('detects heavy rain (>80mm)', () => {
      const conditions = detectSevereConditions(severeRainWeather);
      const rain = conditions.find((c) => c.type === 'heavy_rain');
      expect(rain).toBeDefined();
      expect(rain!.value).toBe(95);
    });

    it('detects extreme heat (>42°C)', () => {
      const conditions = detectSevereConditions(severeHeatWeather);
      const heat = conditions.find((c) => c.type === 'extreme_heat');
      expect(heat).toBeDefined();
      expect(heat!.value).toBe(44);
    });

    it('detects high wind (>60 km/h)', () => {
      const conditions = detectSevereConditions(severeWindWeather);
      const wind = conditions.find((c) => c.type === 'high_wind');
      expect(wind).toBeDefined();
      expect(wind!.value).toBe(65);
    });

    it('detects multiple conditions simultaneously', () => {
      const multiSevere: OpenMeteoResponse = {
        current: { temperature_2m: 40, precipitation: 0, weather_code: 0, wind_speed_10m: 70 },
        daily: {
          time: ['2026-03-27', '2026-03-28'],
          temperature_2m_max: [41, 45],
          temperature_2m_min: [30, 32],
          precipitation_sum: [0, 100],
        },
      };
      const conditions = detectSevereConditions(multiSevere);
      expect(conditions.length).toBeGreaterThanOrEqual(2);
      expect(conditions.some((c) => c.type === 'extreme_heat')).toBe(true);
      expect(conditions.some((c) => c.type === 'high_wind')).toBe(true);
    });

    it('skips rain/heat checks when daily has only today (no tomorrow)', () => {
      const oneDay: OpenMeteoResponse = {
        current: { temperature_2m: 30, precipitation: 0, weather_code: 0, wind_speed_10m: 20 },
        daily: {
          time: ['2026-03-27'],
          temperature_2m_max: [50],
          temperature_2m_min: [35],
          precipitation_sum: [200],
        },
      };
      const conditions = detectSevereConditions(oneDay);
      expect(conditions.find((c) => c.type === 'heavy_rain')).toBeUndefined();
      expect(conditions.find((c) => c.type === 'extreme_heat')).toBeUndefined();
    });
  });

  describe('buildSevereWeatherAlert', () => {
    it('includes region name in header', () => {
      const conditions = [{ type: 'heavy_rain' as const, value: 95, threshold: 80, unit: 'mm' }];
      const message = buildSevereWeatherAlert(conditions, 'Conakry', []);
      expect(message).toContain('ALERTE MÉTÉO — Conakry');
    });

    it('includes condition details', () => {
      const conditions = [{ type: 'heavy_rain' as const, value: 95, threshold: 80, unit: 'mm' }];
      const message = buildSevereWeatherAlert(conditions, 'Conakry', []);
      expect(message).toContain('95 mm');
      expect(message).toContain('Fortes pluies');
    });

    it('includes crop-specific tips when crops provided', () => {
      const conditions = [{ type: 'heavy_rain' as const, value: 95, threshold: 80, unit: 'mm' }];
      const message = buildSevereWeatherAlert(conditions, 'Conakry', ['riz', 'tomate']);
      expect(message).toContain('riz');
      expect(message).toContain('tomate');
      expect(message).toContain('rizières');
      expect(message).toContain('mildiou');
    });

    it('includes generic tips when no crops', () => {
      const conditions = [{ type: 'extreme_heat' as const, value: 44, threshold: 42, unit: '°C' }];
      const message = buildSevereWeatherAlert(conditions, 'Kaolack', []);
      expect(message).toContain('paillis');
    });

    it('includes opt-out instructions', () => {
      const conditions = [{ type: 'high_wind' as const, value: 65, threshold: 60, unit: 'km/h' }];
      const message = buildSevereWeatherAlert(conditions, 'Thiès', []);
      expect(message).toContain('stop météo');
    });

    it('handles multiple conditions', () => {
      const conditions = [
        { type: 'heavy_rain' as const, value: 90, threshold: 80, unit: 'mm' },
        { type: 'high_wind' as const, value: 70, threshold: 60, unit: 'km/h' },
      ];
      const message = buildSevereWeatherAlert(conditions, 'Dakar', ['maïs']);
      expect(message).toContain('Fortes pluies');
      expect(message).toContain('Vents violents');
      expect(message).toContain('maïs');
    });
  });

  describe('checkSevereWeatherAlerts', () => {
    it('skips when no eligible users', async () => {
      mockPrisma.profile.findMany.mockResolvedValue([]);

      await checkSevereWeatherAlerts();

      expect(mockFetchWeather).not.toHaveBeenCalled();
      expect(mockSendMessage).not.toHaveBeenCalled();
    });

    it('fetches weather and sends alert when conditions are severe', async () => {
      mockPrisma.profile.findMany.mockResolvedValue([
        {
          id: 'user1',
          account: { phoneNumber: '224623000001', countryId: 'GN' },
          region: { name: 'Conakry' },
          userCrops: [{ crop: { name: 'riz' } }],
        },
      ] as never);

      mockGetCentroids.mockReturnValue({ Conakry: [9.5, -13.7] } as never);
      mockFetchWeather.mockResolvedValue(severeRainWeather);
      mockPrisma.profile.updateMany.mockResolvedValue({ count: 1 } as never);

      await checkSevereWeatherAlerts();

      expect(mockFetchWeather).toHaveBeenCalledWith(9.5, -13.7);
      expect(mockSendMessage).toHaveBeenCalledTimes(1);
      expect(mockSendMessage.mock.calls[0][0]).toBe('224623000001');
      const messageBody = (mockSendMessage.mock.calls[0][1] as { text: { body: string } }).text.body;
      expect(messageBody).toContain('ALERTE MÉTÉO');
      expect(messageBody).toContain('riz');
      // Batch update after successful send
      expect(mockPrisma.profile.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['user1'] } },
        data: { lastWeatherAlertAt: expect.any(Date) },
      });
    });

    it('does not even fetch the weather for a phone whose access was withdrawn', async () => {
      mockPrisma.profile.findMany.mockResolvedValue([
        {
          id: 'user1',
          account: { phoneNumber: '224623000001', countryId: 'GN' },
          region: { name: 'Conakry' },
          userCrops: [{ crop: { name: 'riz' } }],
        },
      ] as never);
      mockPrisma.allowedPhone.findMany.mockResolvedValueOnce([]);
      mockGetCentroids.mockReturnValue({ Conakry: [9.5, -13.7] } as never);

      await checkSevereWeatherAlerts();

      expect(mockFetchWeather).not.toHaveBeenCalled();
      expect(mockSendMessage).not.toHaveBeenCalled();
    });

    it('does not send alerts for normal weather', async () => {
      mockPrisma.profile.findMany.mockResolvedValue([
        {
          id: 'user1',
          account: { phoneNumber: '224623000001', countryId: 'GN' },
          region: { name: 'Conakry' },
          userCrops: [],
        },
      ] as never);

      mockGetCentroids.mockReturnValue({ Conakry: [9.5, -13.7] } as never);
      mockFetchWeather.mockResolvedValue(normalWeather);

      await checkSevereWeatherAlerts();

      expect(mockSendMessage).not.toHaveBeenCalled();
    });

    it('does not update lastWeatherAlertAt when send fails', async () => {
      mockPrisma.profile.findMany.mockResolvedValue([
        {
          id: 'user1',
          account: { phoneNumber: '224623000001', countryId: 'GN' },
          region: { name: 'Conakry' },
          userCrops: [],
        },
      ] as never);

      mockGetCentroids.mockReturnValue({ Conakry: [9.5, -13.7] } as never);
      mockFetchWeather.mockResolvedValue(severeRainWeather);
      mockSendMessage.mockRejectedValue(new Error('WhatsApp API down'));

      await checkSevereWeatherAlerts();

      // No updateMany called — send failed, so no users to stamp
      expect(mockPrisma.profile.updateMany).not.toHaveBeenCalled();
    });

    it('sends alerts to multiple users in the same region', async () => {
      mockPrisma.profile.findMany.mockResolvedValue([
        {
          id: 'user1',
          account: { phoneNumber: '224623000001', countryId: 'GN' },
          region: { name: 'Conakry' },
          userCrops: [{ crop: { name: 'riz' } }],
        },
        {
          id: 'user2',
          account: { phoneNumber: '224623000002', countryId: 'GN' },
          region: { name: 'Conakry' },
          userCrops: [{ crop: { name: 'tomate' } }],
        },
      ] as never);

      mockGetCentroids.mockReturnValue({ Conakry: [9.5, -13.7] } as never);
      mockFetchWeather.mockResolvedValue(severeRainWeather);
      mockPrisma.profile.updateMany.mockResolvedValue({ count: 2 } as never);

      await checkSevereWeatherAlerts();

      expect(mockSendMessage).toHaveBeenCalledTimes(2);
      const msg1 = (mockSendMessage.mock.calls[0][1] as { text: { body: string } }).text.body;
      const msg2 = (mockSendMessage.mock.calls[1][1] as { text: { body: string } }).text.body;
      expect(msg1).toContain('riz');
      expect(msg2).toContain('tomate');
    });

    it('batch-updates lastWeatherAlertAt for successfully sent users', async () => {
      mockPrisma.profile.findMany.mockResolvedValue([
        {
          id: 'user1',
          account: { phoneNumber: '224623000001', countryId: 'GN' },
          region: { name: 'Conakry' },
          userCrops: [{ crop: { name: 'riz' } }],
        },
      ] as never);

      mockGetCentroids.mockReturnValue({ Conakry: [9.5, -13.7] } as never);
      mockCBExecute.mockImplementation((fn: () => Promise<unknown>) => fn());
      mockFetchWeather.mockResolvedValue(severeRainWeather);
      mockPrisma.profile.updateMany.mockResolvedValue({ count: 1 } as never);

      await checkSevereWeatherAlerts();

      expect(mockSendMessage).toHaveBeenCalledTimes(1);
      expect(mockPrisma.profile.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['user1'] } },
        data: { lastWeatherAlertAt: expect.any(Date) },
      });
    });

    it('fetches weather once per region even with multiple users', async () => {
      mockPrisma.profile.findMany.mockResolvedValue([
        {
          id: 'user1',
          account: { phoneNumber: '224623000001', countryId: 'GN' },
          region: { name: 'Conakry' },
          userCrops: [],
        },
        {
          id: 'user2',
          account: { phoneNumber: '224623000002', countryId: 'GN' },
          region: { name: 'Conakry' },
          userCrops: [],
        },
      ] as never);

      mockGetCentroids.mockReturnValue({ Conakry: [9.5, -13.7] } as never);
      mockFetchWeather.mockResolvedValue(normalWeather);

      await checkSevereWeatherAlerts();

      // Only one fetch for both users in same region
      expect(mockFetchWeather).toHaveBeenCalledTimes(1);
    });

    it('continues to other regions when one fetch fails', async () => {
      mockPrisma.profile.findMany.mockResolvedValue([
        {
          id: 'user1',
          account: { phoneNumber: '224623000001', countryId: 'GN' },
          region: { name: 'Conakry' },
          userCrops: [],
        },
        {
          id: 'user2',
          account: { phoneNumber: '221770000001', countryId: 'SN' },
          region: { name: 'Dakar' },
          userCrops: [],
        },
      ] as never);

      mockGetCentroids.mockImplementation((code) => {
        if (code === 'GN') return { Conakry: [9.5, -13.7] } as never;
        return { Dakar: [14.7, -17.5] } as never;
      });

      // First region fails, second succeeds with severe weather
      mockFetchWeather
        .mockRejectedValueOnce(new Error('API down'))
        .mockResolvedValueOnce(severeRainWeather);

      mockPrisma.profile.updateMany.mockResolvedValue({ count: 1 } as never);

      await checkSevereWeatherAlerts();

      expect(mockFetchWeather).toHaveBeenCalledTimes(2);
      // Only Dakar user gets alert
      expect(mockSendMessage).toHaveBeenCalledTimes(1);
      expect(mockSendMessage.mock.calls[0][0]).toBe('221770000001');
    });

    it('prevents concurrent runs via guard flag', async () => {
      mockPrisma.profile.findMany.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve([]), 100)) as never,
      );

      const run1 = checkSevereWeatherAlerts();
      const run2 = checkSevereWeatherAlerts();

      await Promise.all([run1, run2]);

      // findMany called only once (second run skipped)
      expect(mockPrisma.profile.findMany).toHaveBeenCalledTimes(1);
    });
  });
});
