/**
 * Open-Meteo client (no API key).
 * Geocoding: https://geocoding-api.open-meteo.com/v1/search
 * Forecast:  https://api.open-meteo.com/v1/forecast
 */

export type GeoResult = {
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  timezone?: string;
};

export type ForecastBundle = {
  location: GeoResult;
  current: {
    temperature: number;
    weatherCode: number;
    windSpeed: number;
    precipitation: number;
  };
  daily: Array<{
    date: string;
    weatherCode: number;
    tempMin: number;
    tempMax: number;
  }>;
  timezone: string;
  localTimeIso: string;
};

const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

export async function geocodeLocation(
  name: string,
  language = "vi",
): Promise<GeoResult | null> {
  const url = new URL(GEO_URL);
  url.searchParams.set("name", name);
  url.searchParams.set("count", "1");
  url.searchParams.set("language", language);
  url.searchParams.set("format", "json");

  const res = await fetch(url.toString(), {
    next: { revalidate: 3600 },
  });
  if (!res.ok) {
    throw new Error(`Geocoding failed (${res.status})`);
  }
  const data = (await res.json()) as {
    results?: Array<{
      name: string;
      latitude: number;
      longitude: number;
      country?: string;
      admin1?: string;
      timezone?: string;
    }>;
  };
  const first = data.results?.[0];
  if (!first) return null;
  return {
    name: first.name,
    latitude: first.latitude,
    longitude: first.longitude,
    country: first.country,
    admin1: first.admin1,
    timezone: first.timezone,
  };
}

export async function fetchForecast(
  location: GeoResult,
  temperatureUnit: "celsius" | "fahrenheit" = "celsius",
): Promise<ForecastBundle> {
  const url = new URL(FORECAST_URL);
  url.searchParams.set("latitude", String(location.latitude));
  url.searchParams.set("longitude", String(location.longitude));
  url.searchParams.set(
    "current",
    "temperature_2m,weather_code,wind_speed_10m,precipitation",
  );
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,temperature_2m_min",
  );
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("forecast_days", "7");
  url.searchParams.set(
    "temperature_unit",
    temperatureUnit === "fahrenheit" ? "fahrenheit" : "celsius",
  );
  url.searchParams.set("wind_speed_unit", "kmh");

  const res = await fetch(url.toString(), {
    next: { revalidate: 600 },
  });
  if (!res.ok) {
    throw new Error(`Forecast failed (${res.status})`);
  }

  const data = (await res.json()) as {
    timezone?: string;
    current?: {
      time?: string;
      temperature_2m?: number;
      weather_code?: number;
      wind_speed_10m?: number;
      precipitation?: number;
    };
    daily?: {
      time?: string[];
      weather_code?: number[];
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
    };
  };

  const current = data.current;
  if (
    current?.temperature_2m == null ||
    current.weather_code == null ||
    current.wind_speed_10m == null
  ) {
    throw new Error("Forecast response missing current weather fields");
  }

  const times = data.daily?.time ?? [];
  const codes = data.daily?.weather_code ?? [];
  const maxes = data.daily?.temperature_2m_max ?? [];
  const mins = data.daily?.temperature_2m_min ?? [];

  const daily = times.map((date, i) => ({
    date,
    weatherCode: codes[i] ?? 3,
    tempMin: mins[i] ?? current.temperature_2m!,
    tempMax: maxes[i] ?? current.temperature_2m!,
  }));

  return {
    location,
    current: {
      temperature: current.temperature_2m,
      weatherCode: current.weather_code,
      windSpeed: current.wind_speed_10m,
      precipitation: current.precipitation ?? 0,
    },
    daily,
    timezone: data.timezone ?? location.timezone ?? "UTC",
    localTimeIso: current.time ?? new Date().toISOString(),
  };
}

export async function fetchWeatherForPlace(
  place: string,
  temperatureUnit: "celsius" | "fahrenheit" = "celsius",
): Promise<ForecastBundle | { error: string }> {
  // Try Vietnamese first, then English fallback for international cities
  let geo = await geocodeLocation(place, "vi");
  if (!geo) {
    geo = await geocodeLocation(place, "en");
  }
  if (!geo) {
    return {
      error: `Không tìm thấy địa điểm “${place}”. Thử tên thành phố khác (vd: Hà Nội, Ho Chi Minh City, Tokyo).`,
    };
  }
  return fetchForecast(geo, temperatureUnit);
}
