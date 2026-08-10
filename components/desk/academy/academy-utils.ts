import {
  BookIcon,
  CandlestickChartIcon,
  CompassIcon,
  GaugeIcon,
  LandmarkIcon,
  LayersIcon,
  ShieldIcon,
  TrendingUpIcon,
  type LucideIcon,
} from "lucide-react";

import type { Localized } from "@/lib/academy";
import type { Locale } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n";

/** Pick the active language from a Localized pair. */
export function pick(locale: Locale, l: Localized): string {
  return locale === "vi" ? l.vi : l.en;
}

/** Shared hook: locale + pick bound to it. */
export function useL10n() {
  const { locale } = useI18n();
  return { locale, pick: (l: Localized) => pick(locale, l) };
}

/** Resolve a chapter icon key (from lib/academy data) to a Lucide component. */
export function chapterIcon(key: string): LucideIcon {
  switch (key) {
    case "layers":
      return LayersIcon;
    case "landmark":
      return LandmarkIcon;
    case "trending-up":
      return TrendingUpIcon;
    case "gauge":
      return GaugeIcon;
    case "candlestick":
      return CandlestickChartIcon;
    case "compass":
      return CompassIcon;
    case "shield":
      return ShieldIcon;
    case "book":
    default:
      return BookIcon;
  }
}
