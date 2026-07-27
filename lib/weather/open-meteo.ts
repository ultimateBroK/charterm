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

const KNOWN_LOCATIONS: Record<string, GeoResult> = {
  // Quảng Ninh / Hạ Long
  "ha long": { name: "Hạ Long", latitude: 20.9505, longitude: 107.0733, country: "Việt Nam", admin1: "Quảng Ninh", timezone: "Asia/Ho_Chi_Minh" },
  "hạ long": { name: "Hạ Long", latitude: 20.9505, longitude: 107.0733, country: "Việt Nam", admin1: "Quảng Ninh", timezone: "Asia/Ho_Chi_Minh" },
  "quang ninh": { name: "Quảng Ninh", latitude: 21.0069, longitude: 107.2925, country: "Việt Nam", admin1: "Quảng Ninh", timezone: "Asia/Ho_Chi_Minh" },
  "quảng ninh": { name: "Quảng Ninh", latitude: 21.0069, longitude: 107.2925, country: "Việt Nam", admin1: "Quảng Ninh", timezone: "Asia/Ho_Chi_Minh" },

  // Hà Nội
  "ha noi": { name: "Hà Nội", latitude: 21.0285, longitude: 105.8542, country: "Việt Nam", admin1: "Hà Nội", timezone: "Asia/Ho_Chi_Minh" },
  "hà nội": { name: "Hà Nội", latitude: 21.0285, longitude: 105.8542, country: "Việt Nam", admin1: "Hà Nội", timezone: "Asia/Ho_Chi_Minh" },

  // TP Hồ Chí Minh / Sài Gòn
  "sai gon": { name: "TP. Hồ Chí Minh", latitude: 10.8231, longitude: 106.6297, country: "Việt Nam", admin1: "TP. Hồ Chí Minh", timezone: "Asia/Ho_Chi_Minh" },
  "sài gòn": { name: "TP. Hồ Chí Minh", latitude: 10.8231, longitude: 106.6297, country: "Việt Nam", admin1: "TP. Hồ Chí Minh", timezone: "Asia/Ho_Chi_Minh" },
  "tphcm": { name: "TP. Hồ Chí Minh", latitude: 10.8231, longitude: 106.6297, country: "Việt Nam", admin1: "TP. Hồ Chí Minh", timezone: "Asia/Ho_Chi_Minh" },
  "ho chi minh": { name: "TP. Hồ Chí Minh", latitude: 10.8231, longitude: 106.6297, country: "Việt Nam", admin1: "TP. Hồ Chí Minh", timezone: "Asia/Ho_Chi_Minh" },

  // Đà Nẵng
  "da nang": { name: "Đà Nẵng", latitude: 16.0544, longitude: 108.2022, country: "Việt Nam", admin1: "Đà Nẵng", timezone: "Asia/Ho_Chi_Minh" },
  "đà nẵng": { name: "Đà Nẵng", latitude: 16.0544, longitude: 108.2022, country: "Việt Nam", admin1: "Đà Nẵng", timezone: "Asia/Ho_Chi_Minh" },

  // Hải Phòng
  "hai phong": { name: "Hải Phòng", latitude: 20.8449, longitude: 106.6881, country: "Việt Nam", admin1: "Hải Phòng", timezone: "Asia/Ho_Chi_Minh" },
  "hải phòng": { name: "Hải Phòng", latitude: 20.8449, longitude: 106.6881, country: "Việt Nam", admin1: "Hải Phòng", timezone: "Asia/Ho_Chi_Minh" },

  // Cần Thơ
  "can tho": { name: "Cần Thơ", latitude: 10.0452, longitude: 105.7469, country: "Việt Nam", admin1: "Cần Thơ", timezone: "Asia/Ho_Chi_Minh" },

  // Nha Trang
  "nha trang": { name: "Nha Trang", latitude: 12.2388, longitude: 109.1967, country: "Việt Nam", admin1: "Khánh Hòa", timezone: "Asia/Ho_Chi_Minh" },

  // Đà Lạt
  "da lat": { name: "Đà Lạt", latitude: 11.9404, longitude: 108.4583, country: "Việt Nam", admin1: "Lâm Đồng", timezone: "Asia/Ho_Chi_Minh" },

  // Vũng Tàu
  "vung tau": { name: "Vũng Tàu", latitude: 10.3460, longitude: 107.0843, country: "Việt Nam", admin1: "Bà Rịa - Vũng Tàu", timezone: "Asia/Ho_Chi_Minh" },

  // Huế
  "hue": { name: "Huế", latitude: 16.4637, longitude: 107.5909, country: "Việt Nam", admin1: "Thừa Thiên Huế", timezone: "Asia/Ho_Chi_Minh" },

  // Quảng Trị
  "quang tri": { name: "Quảng Trị", latitude: 16.7500, longitude: 107.1833, country: "Việt Nam", admin1: "Quảng Trị", timezone: "Asia/Ho_Chi_Minh" },

  // Quảng Bình
  "quang binh": { name: "Đồng Hới, Quảng Bình", latitude: 17.4833, longitude: 106.6000, country: "Việt Nam", admin1: "Quảng Bình", timezone: "Asia/Ho_Chi_Minh" },

  // Bình Dương
  "binh duong": { name: "Bình Dương", latitude: 11.1604, longitude: 106.6491, country: "Việt Nam", admin1: "Bình Dương", timezone: "Asia/Ho_Chi_Minh" },

  // Đồng Nai
  "dong nai": { name: "Biên Hòa, Đồng Nai", latitude: 10.9575, longitude: 106.8427, country: "Việt Nam", admin1: "Đồng Nai", timezone: "Asia/Ho_Chi_Minh" },

  // Thanh Hóa
  "thanh hoa": { name: "Thanh Hóa", latitude: 19.8075, longitude: 105.7764, country: "Việt Nam", admin1: "Thanh Hóa", timezone: "Asia/Ho_Chi_Minh" },

  // Nghệ An / Vinh
  "nghe an": { name: "Vinh, Nghệ An", latitude: 18.6734, longitude: 105.6923, country: "Việt Nam", admin1: "Nghệ An", timezone: "Asia/Ho_Chi_Minh" },
};

export async function geocodeLocation(
  name: string,
  language = "vi",
): Promise<GeoResult | null> {
  const normName = name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,]/g, "")
    .trim();

  // 1. Check exact key match
  if (KNOWN_LOCATIONS[normName]) {
    return KNOWN_LOCATIONS[normName];
  }

  // 2. Check substring match against KNOWN_LOCATIONS
  for (const [key, loc] of Object.entries(KNOWN_LOCATIONS)) {
    if (normName.includes(key)) {
      return loc;
    }
  }

  // 3. Fallback to Open-Meteo search with clean unaccented main query term
  const firstWord = normName.split(" ")[0] || name;
  const url = new URL(GEO_URL);
  url.searchParams.set("name", firstWord);
  url.searchParams.set("count", "10");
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
      country_code?: string;
      admin1?: string;
      feature_code?: string;
      population?: number;
      timezone?: string;
    }>;
  };
  const results = data.results ?? [];
  if (results.length === 0) return null;

  // Rank results by relevance, country code, admin feature code, and population
  const sorted = [...results].sort((a, b) => {
    const aVn = a.country_code === "VN" ? 1 : 0;
    const bVn = b.country_code === "VN" ? 1 : 0;
    if (aVn !== bVn) return bVn - aVn;

    const featureRank = (code?: string) => {
      if (code === "ADM1" || code === "ADM2") return 100;
      if (code === "PPLC" || code === "PPLA") return 90;
      if (code === "PPLA2" || code === "PPLA3") return 80;
      if (code === "PPL") return 50;
      return 10;
    };

    const rankA = featureRank(a.feature_code) * 1000 + (a.population ?? 0);
    const rankB = featureRank(b.feature_code) * 1000 + (b.population ?? 0);

    return rankB - rankA;
  });

  const best = sorted[0];
  const displayName =
    best.admin1 && best.admin1 !== best.name
      ? `${best.name}, ${best.admin1}`
      : best.name;

  return {
    name: displayName,
    latitude: best.latitude,
    longitude: best.longitude,
    country: best.country,
    admin1: best.admin1,
    timezone: best.timezone,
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
