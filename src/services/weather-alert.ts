import { prisma } from '../lib/prisma.js';
import { SEVERE_RAIN_MM, SEVERE_HEAT_C, SEVERE_WIND_KMH, WEATHER_ALERT_COOLDOWN_HOURS } from '../lib/constants.js';
import { getRegionCentroids, toCountryCode } from '../lib/country-config.js';
import { fetchWeatherData, weatherCircuitBreaker } from './weather.js';
import { CircuitBreakerOpenError } from '../lib/circuit-breaker.js';
import { keepAuthorizedPhones } from './authorization.js';
import { sendMessage } from './whatsapp.js';
import type { OpenMeteoResponse } from './weather.js';
import type { CountryCode } from '../types/domain.js';

export interface SevereCondition {
  type: 'heavy_rain' | 'extreme_heat' | 'high_wind';
  value: number;
  threshold: number;
  unit: string;
}

interface AlertProfile {
  id: string;
  account: { phoneNumber: string; countryId: string };
  region: { name: string };
  userCrops: Array<{ crop: { name: string } }>;
}

let isWeatherAlertRunning = false;

export function detectSevereConditions(data: OpenMeteoResponse): SevereCondition[] {
  const conditions: SevereCondition[] = [];
  const { daily } = data;

  // Check tomorrow's forecast (index 1) for proactive alerts
  if (daily.time.length > 1) {
    const rain = daily.precipitation_sum[1];
    if (rain >= SEVERE_RAIN_MM) {
      conditions.push({ type: 'heavy_rain', value: rain, threshold: SEVERE_RAIN_MM, unit: 'mm' });
    }

    const maxTemp = daily.temperature_2m_max[1];
    if (maxTemp >= SEVERE_HEAT_C) {
      conditions.push({ type: 'extreme_heat', value: maxTemp, threshold: SEVERE_HEAT_C, unit: '°C' });
    }
  }

  // Wind from current conditions (daily doesn't include wind)
  const wind = data.current.wind_speed_10m;
  if (wind >= SEVERE_WIND_KMH) {
    conditions.push({ type: 'high_wind', value: wind, threshold: SEVERE_WIND_KMH, unit: 'km/h' });
  }

  return conditions;
}

const CROP_PROTECTION_TIPS: Record<string, Record<SevereCondition['type'], string>> = {
  'riz': {
    heavy_rain: 'Vérifiez les digues et le drainage de vos rizières',
    extreme_heat: 'Maintenez le niveau d\'eau dans les rizières pour protéger les plants',
    high_wind: 'Surveillez la verse du riz — renforcez les digues si nécessaire',
  },
  'tomate': {
    heavy_rain: 'Couvrez les planches de tomates et traitez préventivement contre le mildiou',
    extreme_heat: 'Arrosez tôt le matin et utilisez du paillis autour des plants',
    high_wind: 'Renforcez les tuteurs de vos plants de tomates',
  },
  'oignon': {
    heavy_rain: 'Surélevez les planches d\'oignons et améliorez le drainage',
    extreme_heat: 'Paillez et arrosez en fin de journée pour éviter le stress thermique',
    high_wind: 'Protégez les jeunes plants avec des brise-vent temporaires',
  },
  'arachide': {
    heavy_rain: 'Vérifiez le drainage — l\'excès d\'eau favorise les aflatoxines',
    extreme_heat: 'Les arachides tolèrent la chaleur, mais arrosez si le sol se fissure',
    high_wind: 'Pas d\'action urgente nécessaire pour l\'arachide',
  },
  'maïs': {
    heavy_rain: 'Vérifiez le drainage et surveillez les maladies fongiques',
    extreme_heat: 'Arrosez abondamment — le maïs est sensible au stress hydrique en floraison',
    high_wind: 'Buttez les pieds de maïs pour renforcer l\'ancrage',
  },
  'manioc': {
    heavy_rain: 'Vérifiez que les buttes ne sont pas érodées par la pluie',
    extreme_heat: 'Le manioc est résistant à la chaleur — pas d\'action urgente',
    high_wind: 'Pas d\'action urgente nécessaire pour le manioc',
  },
  'cacao': {
    heavy_rain: 'Surveillez la pourriture brune des cabosses — traitez préventivement',
    extreme_heat: 'Vérifiez l\'ombrage — les cacaoyers sont sensibles au soleil direct',
    high_wind: 'Inspectez les arbres d\'ombrage pour éviter les chutes de branches',
  },
};

const GENERIC_TIPS: Record<SevereCondition['type'], string> = {
  heavy_rain: 'Vérifiez le drainage de vos parcelles et protégez les jeunes plants',
  extreme_heat: 'Arrosez tôt le matin, utilisez du paillis et évitez de travailler aux heures les plus chaudes',
  high_wind: 'Protégez vos jeunes plants et renforcez les tuteurs',
};

const CONDITION_LABELS: Record<SevereCondition['type'], { emoji: string; label: string }> = {
  heavy_rain: { emoji: '🌊', label: 'Fortes pluies' },
  extreme_heat: { emoji: '🔥', label: 'Chaleur extrême' },
  high_wind: { emoji: '💨', label: 'Vents violents' },
};

export function buildSevereWeatherAlert(
  conditions: SevereCondition[],
  regionName: string,
  userCrops: string[],
): string {
  const lines: string[] = [
    '⚠️ *ALERTE MÉTÉO — ' + regionName + '*',
    '',
  ];

  for (const cond of conditions) {
    const { emoji, label } = CONDITION_LABELS[cond.type];
    lines.push(`${emoji} *${label}* : ${Math.round(cond.value)} ${cond.unit} (seuil : ${cond.threshold} ${cond.unit})`);
  }

  lines.push('', '🛡️ *Actions recommandées :*');

  // Crop-specific tips
  const tipsAdded = new Set<string>();
  for (const cropName of userCrops) {
    const cropKey = cropName.toLowerCase();
    const tips = CROP_PROTECTION_TIPS[cropKey];
    if (tips) {
      for (const cond of conditions) {
        const tip = tips[cond.type];
        if (tip && !tipsAdded.has(tip)) {
          lines.push(`• 🌾 ${cropName} : ${tip}`);
          tipsAdded.add(tip);
        }
      }
    }
  }

  // Generic tips for conditions without crop-specific advice
  for (const cond of conditions) {
    const genericTip = GENERIC_TIPS[cond.type];
    if (!tipsAdded.has(genericTip)) {
      lines.push(`• ${genericTip}`);
      tipsAdded.add(genericTip);
    }
  }

  lines.push('', 'Envoyez "stop météo" pour désactiver ces alertes.');

  return lines.join('\n');
}

export async function checkSevereWeatherAlerts(): Promise<void> {
  if (isWeatherAlertRunning) {
    console.warn('[weather-alert] Already running, skipping');
    return;
  }
  isWeatherAlertRunning = true;

  try {
    const cooldownDate = new Date(Date.now() - WEATHER_ALERT_COOLDOWN_HOURS * 60 * 60 * 1000);

    // Get distinct regions with eligible profiles
    const eligible = await prisma.profile.findMany({
      where: {
        onboardingState: 'ACTIVE',
        weatherAlertsOptOut: false,
        allNotificationsOptOut: false,
        regionId: { not: null },
        OR: [
          { lastWeatherAlertAt: null },
          { lastWeatherAlertAt: { lt: cooldownDate } },
        ],
      },
      select: {
        id: true,
        account: { select: { phoneNumber: true, countryId: true } },
        region: { select: { name: true } },
        userCrops: { select: { crop: { select: { name: true } } } },
      },
    }) as AlertProfile[];
    const profiles = await keepAuthorizedPhones(eligible, (profile) => profile.account.phoneNumber);

    if (profiles.length === 0) {
      console.warn('[weather-alert] No eligible profiles');
      return;
    }

    // Group profiles by region+country for batch weather fetching
    const regionMap = new Map<string, { countryCode: CountryCode; regionName: string; profiles: AlertProfile[] }>();
    for (const profile of profiles) {
      const key = `${profile.account.countryId}:${profile.region.name}`;
      if (!regionMap.has(key)) {
        regionMap.set(key, {
          countryCode: toCountryCode(profile.account.countryId),
          regionName: profile.region.name,
          profiles: [],
        });
      }
      regionMap.get(key)!.profiles.push(profile);
    }

    console.warn(`[weather-alert] Checking ${regionMap.size} region(s) for ${profiles.length} profile(s)`);

    const REGION_CONCURRENCY = 5;
    const regionEntries = [...regionMap.values()];
    let circuitBroken = false;

    for (let i = 0; i < regionEntries.length && !circuitBroken; i += REGION_CONCURRENCY) {
      const batch = regionEntries.slice(i, i + REGION_CONCURRENCY);
      await Promise.allSettled(batch.map((regionData) => processRegion(regionData)));
    }

    async function processRegion(regionData: { countryCode: CountryCode; regionName: string; profiles: AlertProfile[] }): Promise<void> {
      const { countryCode, regionName, profiles: regionProfiles } = regionData;
      const centroids = getRegionCentroids(countryCode);
      const coords = centroids[regionName];

      if (!coords) {
        console.warn(`[weather-alert] No coordinates for ${regionName} (${countryCode})`);
        return;
      }

      let weatherData: OpenMeteoResponse;
      try {
        weatherData = await weatherCircuitBreaker.execute(() => fetchWeatherData(coords[0], coords[1]));
      } catch (err) {
        if (err instanceof CircuitBreakerOpenError) {
          console.warn('[weather-alert] Circuit breaker open, aborting remaining regions');
          circuitBroken = true;
          return;
        }
        console.error(`[weather-alert] Failed to fetch weather for ${regionName}:`, err);
        return;
      }

      const conditions = detectSevereConditions(weatherData);
      if (conditions.length === 0) return;

      console.warn(`[weather-alert] Severe conditions in ${regionName}: ${conditions.map((c) => c.type).join(', ')}`);

      // Send alerts, then batch-update successful sends
      const sentProfileIds: string[] = [];
      for (const profile of regionProfiles) {
        const cropNames = profile.userCrops.map((uc) => uc.crop.name);
        const message = buildSevereWeatherAlert(conditions, regionName, cropNames);

        try {
          await sendMessage(profile.account.phoneNumber, { type: 'text', text: { body: message } });
          sentProfileIds.push(profile.id);
        } catch (err) {
          console.error(`[weather-alert] Failed to send to ...${profile.account.phoneNumber.slice(-4)}:`, err);
        }
      }

      if (sentProfileIds.length > 0) {
        await prisma.profile.updateMany({
          where: { id: { in: sentProfileIds } },
          data: { lastWeatherAlertAt: new Date() },
        });
      }
    }
  } finally {
    isWeatherAlertRunning = false;
  }
}

export function _resetWeatherAlertRunning(): void {
  isWeatherAlertRunning = false;
}
