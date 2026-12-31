import { TZ_UTC, TZ_UTC7 } from "@/lib/time/display";

export const DISPLAY_TIMEZONE_IDS = ["utc7", "utc"] as const;
export type DisplayTimezoneId = (typeof DISPLAY_TIMEZONE_IDS)[number];

export interface DisplayTimezoneMeta {
  id: DisplayTimezoneId;
  offsetHours: number;
  iana: string;
  label: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
}

export const DEFAULT_DISPLAY_TIMEZONE: DisplayTimezoneId = "utc7";

export const DISPLAY_TIMEZONES: Record<DisplayTimezoneId, DisplayTimezoneMeta> = {
  utc7: {
    id: "utc7",
    offsetHours: 7,
    iana: TZ_UTC7,
    label: "UTC+7",
    titleVi: "Giờ Việt Nam (UTC+7)",
    titleEn: "Vietnam Time (UTC+7)",
    descVi: "Đồng hồ VN & Macro",
    descEn: "Local clock & Macro",
  },
  utc: {
    id: "utc",
    offsetHours: 0,
    iana: TZ_UTC,
    label: "UTC",
    titleVi: "Giờ quốc tế (UTC)",
    titleEn: "Coordinated Universal (UTC)",
    descVi: "Reset Daily Propr",
    descEn: "Propr daily reset",
  },
};

export function isDisplayTimezoneId(raw: unknown): raw is DisplayTimezoneId {
  return raw === "utc7" || raw === "utc";
}

export function normalizeDisplayTimezone(raw: unknown): DisplayTimezoneId {
  return isDisplayTimezoneId(raw) ? raw : DEFAULT_DISPLAY_TIMEZONE;
}

export function getDisplayTimezoneMeta(raw?: unknown): DisplayTimezoneMeta {
  return DISPLAY_TIMEZONES[normalizeDisplayTimezone(raw)];
}
