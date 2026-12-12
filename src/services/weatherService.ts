// Weather from Open-Meteo (https://open-meteo.com): free, no API key, CORS-enabled.
// Data is CC BY 4.0, so the UI must show an attribution link.

const ENDPOINT = "https://api.open-meteo.com/v1/forecast";
const CACHE_MS = 15 * 60 * 1000;

export type WeatherCondition =
  | "clear"
  | "partly"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "showers"
  | "snow"
  | "storm";

export interface WeatherDay {
  date: string; // YYYY-MM-DD in the location's timezone
  condition: WeatherCondition;
  tempMax: number;
  tempMin: number;
  rainMm: number;
  rainChance: number; // 0–100
}

export interface Weather {
  current: {
    temp: number;
    feelsLike: number;
    humidity: number;
    windKmh: number;
    rainMm: number;
    condition: WeatherCondition;
    isDay: boolean;
  };
  days: WeatherDay[];
}

/** Collapse WMO weather codes into the handful of states the UI draws. */
export const conditionFromCode = (code: number): WeatherCondition => {
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 80 && code <= 82) return "showers";
  if (code >= 95) return "storm";
  return "cloudy";
};

interface OpenMeteoResponse {
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    precipitation: number;
    weather_code: number;
    is_day: number;
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    precipitation_probability_max: (number | null)[];
  };
}

const cache = new Map<string, { at: number; data: Promise<Weather> }>();

/** 7-day forecast plus current conditions. Cached per ~1 km for 15 minutes. */
export const getWeather = (latitude: number, longitude: number): Promise<Weather> => {
  const lat = latitude.toFixed(2);
  const lon = longitude.toFixed(2);
  const key = `${lat},${lon}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;

  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,precipitation,weather_code,is_day",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max",
    timezone: "auto",
    forecast_days: "7",
  });

  const data = fetch(`${ENDPOINT}?${params}`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Weather request failed (${res.status})`);
      const json = (await res.json()) as OpenMeteoResponse;
      const { current: c, daily: d } = json;
      return {
        current: {
          temp: c.temperature_2m,
          feelsLike: c.apparent_temperature,
          humidity: c.relative_humidity_2m,
          windKmh: c.wind_speed_10m,
          rainMm: c.precipitation,
          condition: conditionFromCode(c.weather_code),
          isDay: c.is_day === 1,
        },
        days: d.time.map((date, i) => ({
          date,
          condition: conditionFromCode(d.weather_code[i]),
          tempMax: d.temperature_2m_max[i],
          tempMin: d.temperature_2m_min[i],
          rainMm: d.precipitation_sum[i] ?? 0,
          rainChance: d.precipitation_probability_max[i] ?? 0,
        })),
      } satisfies Weather;
    })
    .catch((err) => {
      cache.delete(key); // don't keep failures around
      throw err;
    });

  cache.set(key, { at: Date.now(), data });
  return data;
};
