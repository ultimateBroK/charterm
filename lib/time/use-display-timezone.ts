"use client";

import { useEffect, useState } from "react";
import { loadLabSettings } from "@/lib/lab-settings";
import {
  DEFAULT_DISPLAY_TIMEZONE,
  getDisplayTimezoneMeta,
  normalizeDisplayTimezone,
  type DisplayTimezoneId,
  type DisplayTimezoneMeta,
} from "@/lib/time/timezone-pref";

/**
 * Returns the active global display timezone from Settings (defaults to UTC+7 on SSR).
 * Reacts live whenever the user switches timezone in Settings without reloading the page.
 */
export function useDisplayTimezone(): DisplayTimezoneMeta {
  const [tzId, setTzId] = useState<DisplayTimezoneId>(DEFAULT_DISPLAY_TIMEZONE);

  useEffect(() => {
    setTzId(normalizeDisplayTimezone(loadLabSettings().displayTimezone));
    const onSettingsChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ displayTimezone?: unknown }>).detail;
      if (detail && "displayTimezone" in detail) {
        setTzId(normalizeDisplayTimezone(detail.displayTimezone));
      } else {
        setTzId(normalizeDisplayTimezone(loadLabSettings().displayTimezone));
      }
    };
    window.addEventListener("charterm:settings-changed", onSettingsChanged);
    return () => {
      window.removeEventListener("charterm:settings-changed", onSettingsChanged);
    };
  }, []);

  return getDisplayTimezoneMeta(tzId);
}
