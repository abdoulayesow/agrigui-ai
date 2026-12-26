import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { handleWeather, weatherCircuitBreaker } from '../../src/services/weather.js';

const MOCK_RESPONSE = {
  current: {
    temperature_2m: 32,
    precipitation: 0,
    weather_code: 1,
    wind_speed_10m: 12,
  },
  daily: {
    time: ['2026-03-26', '2026-03-27', '2026-03-28'],
    temperature_2m_max: [34, 33, 35],
    temperature_2m_min: [22, 21, 23],
    precipitation_sum: [0, 5, 15],
  },
};

const RAINY_RESPONSE = {
  current: {
    temperature_2m: 28,
    precipitation: 25,
    weather_code: 63,
    wind_speed_10m: 8,
  },
  daily: {
    time: ['2026-03-26', '2026-03-27'],
    temperature_2m_max: [30, 29],
    temperature_2m_min: [22, 21],
    precipitation_sum: [25, 30],
  },
};

describe('handleWeather', () => {
  beforeEach(() => {
    weatherCircuitBreaker.reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns formatted weather message for valid region', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(MOCK_RESPONSE), { status: 200 }),
    );

    const result = await handleWeather('Conakry', 'GN');

    expect(result).toContain('*Météo — Conakry*');
    expect(result).toContain('32°C');
    expect(result).toContain('Conseil agricole');
  });

  it('includes 3-day forecast', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(MOCK_RESPONSE), { status: 200 }),
    );

    const result = await handleWeather('Conakry', 'GN');

    expect(result).toContain('*Prévisions :*');
  });

  it('includes drainage tip for heavy rain', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(RAINY_RESPONSE), { status: 200 }),
    );

    const result = await handleWeather('Conakry', 'GN');

    expect(result).toContain('drainage');
  });

  it('returns error message for unknown region', async () => {
    const result = await handleWeather('UnknownRegion', 'GN');

    expect(result).toContain('non disponibles');
  });

  it('returns friendly error on API failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'));

    const result = await handleWeather('Conakry', 'GN');

    expect(result).toContain('Impossible de récupérer');
  });

  it('returns circuit breaker message when breaker is open', async () => {
    // Trip the circuit breaker with consecutive failures
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('fail'));

    for (let i = 0; i < 3; i++) {
      await handleWeather('Conakry', 'GN');
    }

    const result = await handleWeather('Conakry', 'GN');

    expect(result).toContain('temporairement indisponible');
  });

  it('works for Senegal regions', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(MOCK_RESPONSE), { status: 200 }),
    );

    const result = await handleWeather('Dakar', 'SN');

    expect(result).toContain('*Météo — Dakar*');
  });

  it('works for Ivory Coast regions', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(MOCK_RESPONSE), { status: 200 }),
    );

    const result = await handleWeather('Abidjan', 'CI');

    expect(result).toContain('*Météo — Abidjan*');
  });

  it('returns error for HTTP 500', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Server Error', { status: 500 }),
    );

    const result = await handleWeather('Conakry', 'GN');

    expect(result).toContain('Impossible de récupérer');
  });
});
