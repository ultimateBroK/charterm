import type { WeatherWidgetPayload } from "@/components/tool-ui/weather-widget/schema-runtime";

import {
  mapPrecipitationLevel,
  mapWmoToConditionCode,
  maybeApplyWindy,
} from "./map-condition";
import type { ForecastBundle } from "./open-meteo";

const WEEKDAY_LABELS_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const;

function dayLabel(isoDate: string, index: number): string {
  if (index === 0) return "H.nay";
  if (index === 1) return "Mai";
  // isoDate is YYYY-MM-DD in location timezone
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return WEEKDAY_LABELS_VI[date.getUTCDay()] ?? isoDate.slice(5);
}

/** localTimeOfDay in [0, 1] from an ISO local time string (no Z preferred). */
export function localTimeOfDayFromIso(iso: string): number {
  // Open-Meteo current.time is typically "2026-07-19T14:00" (local, no offset)
  const match = iso.match(/T(\d{2}):(\d{2})/);
  if (!match) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 0.5;
    return (d.getHours() * 60 + d.getMinutes()) / (24 * 60);
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return (hours * 60 + minutes) / (24 * 60);
}

export function displayLocationName(bundle: ForecastBundle): string {
  const { name, admin1, country } = bundle.location;
  const parts: string[] = [];

  const addPart = (part?: string) => {
    if (!part) return;
    const clean = part.trim();
    if (!clean) return;
    const exists = parts.some(
      (p) =>
        p.toLowerCase() === clean.toLowerCase() ||
        p.toLowerCase().includes(clean.toLowerCase()) ||
        clean.toLowerCase().includes(p.toLowerCase()),
    );
    if (!exists) {
      parts.push(clean);
    }
  };

  if (name.includes(",")) {
    name.split(",").forEach(addPart);
  } else {
    addPart(name);
  }

  addPart(admin1);
  addPart(country);

  return parts.join(", ");
}

export function toWeatherWidgetPayload(
  bundle: ForecastBundle,
  options: {
    id?: string;
    units?: "celsius" | "fahrenheit";
  } = {},
): WeatherWidgetPayload {
  const units = options.units ?? "celsius";
  const today = bundle.daily[0];
  const condition = maybeApplyWindy(
    mapWmoToConditionCode(bundle.current.weatherCode),
    bundle.current.windSpeed,
  );

  const forecast = bundle.daily.slice(0, 7).map((day, index) => ({
    label: dayLabel(day.date, index),
    tempMin: Math.round(day.tempMin),
    tempMax: Math.round(day.tempMax),
    conditionCode: mapWmoToConditionCode(day.weatherCode),
  }));

  return {
    version: "3.1",
    id: options.id ?? `weather-${bundle.location.latitude}-${bundle.location.longitude}`,
    location: { name: displayLocationName(bundle) },
    units: { temperature: units },
    current: {
      temperature: Math.round(bundle.current.temperature),
      tempMin: Math.round(today?.tempMin ?? bundle.current.temperature),
      tempMax: Math.round(today?.tempMax ?? bundle.current.temperature),
      conditionCode: condition,
      windSpeed: Math.round(bundle.current.windSpeed),
      precipitationLevel: mapPrecipitationLevel(bundle.current.precipitation),
    },
    forecast,
    time: {
      localTimeOfDay: localTimeOfDayFromIso(bundle.localTimeIso),
    },
    updatedAt: new Date().toISOString(),
  };
}
