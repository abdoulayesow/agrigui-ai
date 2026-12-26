import { CircuitBreaker, CircuitBreakerOpenError } from '../lib/circuit-breaker.js';
import { WEATHER_API_TIMEOUT_MS, OPEN_METEO_BASE_URL, WEATHER_CB_WINDOW_SIZE, WEATHER_CB_FAILURE_THRESHOLD, WEATHER_CB_RECOVERY_MS } from '../lib/constants.js';
import { getRegionCentroids, getCurrentSeasonForCountry } from '../lib/country-config.js';
import type { CountryCode } from '../types/domain.js';

export interface CurrentWeather {
  temperature_2m: number;
  precipitation: number;
  weather_code: number;
  wind_speed_10m: number;
}

export interface DailyWeather {
  time: string[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  precipitation_sum: number[];
}

export interface OpenMeteoResponse {
  current: CurrentWeather;
  daily: DailyWeather;
}

const weatherCircuitBreaker = new CircuitBreaker({
  windowSize: WEATHER_CB_WINDOW_SIZE,
  failureThreshold: WEATHER_CB_FAILURE_THRESHOLD,
  failureRate: 0.5,
  recoveryMs: WEATHER_CB_RECOVERY_MS,
  name: 'weather',
});

// WMO Weather Code → French description + emoji
function describeWeatherCode(code: number): { emoji: string; description: string } {
  if (code === 0) return { emoji: '☀️', description: 'Ciel dégagé' };
  if (code <= 3) return { emoji: '⛅', description: 'Partiellement nuageux' };
  if (code <= 48) return { emoji: '🌫️', description: 'Brouillard' };
  if (code <= 57) return { emoji: '🌧️', description: 'Bruine' };
  if (code <= 67) return { emoji: '🌧️', description: 'Pluie' };
  if (code <= 77) return { emoji: '🌨️', description: 'Neige' };
  if (code <= 82) return { emoji: '🌧️', description: 'Averses' };
  if (code <= 86) return { emoji: '🌨️', description: 'Averses de neige' };
  if (code >= 95) return { emoji: '⛈️', description: 'Orage' };
  return { emoji: '🌤️', description: 'Variable' };
}

function formatDayName(dateStr: string): string {
  const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const date = new Date(dateStr + 'T12:00:00');
  return days[date.getDay()];
}

export async function fetchWeatherData(lat: number, lon: number): Promise<OpenMeteoResponse> {
  const url = new URL(OPEN_METEO_BASE_URL);
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lon));
  url.searchParams.set('current', 'temperature_2m,precipitation,weather_code,wind_speed_10m');
  url.searchParams.set('daily', 'temperature_2m_max,temperature_2m_min,precipitation_sum');
  url.searchParams.set('forecast_days', '3');
  url.searchParams.set('timezone', 'Africa/Dakar');

  const response = await fetch(url.toString(), {
    signal: AbortSignal.timeout(WEATHER_API_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo API returned ${response.status}`);
  }

  return response.json() as Promise<OpenMeteoResponse>;
}

function buildAgriculturalTip(current: CurrentWeather, countryCode: CountryCode): string {
  const tips: string[] = [];
  const season = getCurrentSeasonForCountry(countryCode);

  if (current.precipitation > 20) {
    tips.push('Vérifiez le drainage de vos parcelles');
    tips.push('Surveillez les maladies fongiques');
  } else if (current.precipitation > 5) {
    tips.push('Bon moment pour l\'application d\'engrais');
  }

  if (current.temperature_2m > 35) {
    tips.push('Arrosez tôt le matin ou en fin de journée');
    tips.push('Utilisez du paillis pour retenir l\'humidité');
  }

  if (current.wind_speed_10m > 40) {
    tips.push('Protégez vos jeunes plants du vent');
  }

  if (tips.length === 0) {
    tips.push(season.description);
  }

  return tips.map((t) => `• ${t}`).join('\n');
}

function buildWeatherMessage(
  regionName: string,
  data: OpenMeteoResponse,
  countryCode: CountryCode,
): string {
  const { current, daily } = data;
  const { emoji, description } = describeWeatherCode(current.weather_code);

  const lines: string[] = [
    `${emoji} *Météo — ${regionName}*`,
    '',
    `🌡️ Température : ${Math.round(current.temperature_2m)}°C`,
    `${emoji} Conditions : ${description}`,
    `💧 Précipitations : ${current.precipitation} mm`,
    `💨 Vent : ${Math.round(current.wind_speed_10m)} km/h`,
  ];

  // 3-day forecast
  if (daily.time.length > 1) {
    lines.push('', '*Prévisions :*');
    for (let i = 1; i < daily.time.length; i++) {
      const day = formatDayName(daily.time[i]);
      const min = Math.round(daily.temperature_2m_min[i]);
      const max = Math.round(daily.temperature_2m_max[i]);
      const rain = daily.precipitation_sum[i];
      const rainIcon = rain > 5 ? '🌧️' : rain > 0 ? '🌦️' : '☀️';
      lines.push(`${rainIcon} ${day} : ${min}-${max}°C, ${rain} mm`);
    }
  }

  lines.push('', '🌱 *Conseil agricole :*');
  lines.push(buildAgriculturalTip(current, countryCode));

  return lines.join('\n');
}

export async function handleWeather(regionName: string, countryCode: CountryCode): Promise<string> {
  const centroids = getRegionCentroids(countryCode);
  const coords = centroids[regionName];

  if (!coords) {
    return `Données météo non disponibles pour la région ${regionName}.`;
  }

  const [lat, lon] = coords;

  try {
    const data = await weatherCircuitBreaker.execute(() => fetchWeatherData(lat, lon));
    return buildWeatherMessage(regionName, data, countryCode);
  } catch (err: unknown) {
    if (err instanceof CircuitBreakerOpenError) {
      return '🌤️ Le service météo est temporairement indisponible. Veuillez réessayer dans quelques minutes.';
    }
    console.error('[weather] API error:', err);
    return '🌤️ Impossible de récupérer les données météo. Veuillez réessayer plus tard.';
  }
}

export { weatherCircuitBreaker };
