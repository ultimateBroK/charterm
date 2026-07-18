import type {
  PrecipitationLevel,
  WeatherConditionCode,
} from "@/components/tool-ui/weather-widget/schema-runtime";

/**
 * Map Open-Meteo WMO weather interpretation codes → tool-ui WeatherConditionCode.
 * @see https://open-meteo.com/en/docs (WMO Weather interpretation codes)
 */
export function mapWmoToConditionCode(code: number): WeatherConditionCode {
  if (code === 0) return "clear";
  if (code === 1 || code === 2) return "partly-cloudy";
  if (code === 3) return "overcast";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if (code === 61 || code === 63 || code === 80 || code === 81) return "rain";
  if (code === 65 || code === 82) return "heavy-rain";
  if (code === 66 || code === 67) return "sleet";
  if (code >= 71 && code <= 77) return "snow";
  if (code === 85 || code === 86) return "snow";
  if (code === 95) return "thunderstorm";
  if (code === 96 || code === 99) return "hail";
  // Freezing drizzle / other precip → closest match
  if (code === 56 || code === 57) return "sleet";
  return "cloudy";
}

/** Derive precipitation level from precipitation (mm) in the last hour / day. */
export function mapPrecipitationLevel(mm: number | undefined | null): PrecipitationLevel {
  if (mm == null || mm <= 0) return "none";
  if (mm < 1) return "light";
  if (mm < 5) return "moderate";
  return "heavy";
}

/**
 * Heuristic: strong wind with clear/cloudy sky → "windy".
 * Call after mapWmoToConditionCode when wind is high.
 */
export function maybeApplyWindy(
  condition: WeatherConditionCode,
  windSpeedKmh: number | undefined | null,
): WeatherConditionCode {
  if (windSpeedKmh == null || windSpeedKmh < 40) return condition;
  if (
    condition === "clear" ||
    condition === "partly-cloudy" ||
    condition === "cloudy" ||
    condition === "overcast"
  ) {
    return "windy";
  }
  return condition;
}
