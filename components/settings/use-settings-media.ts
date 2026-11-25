"use client";

import { useEffect, useState } from "react";

export type SettingsViewport = {
  /** < 640px: render thumb-first full-height bottom Sheet */
  isMobile: boolean;
  /** >= 1024px: render wide desktop Command Deck with left console rail */
  isDesktop: boolean;
};

export function useSettingsViewport(): SettingsViewport {
  const [viewport, setViewport] = useState<SettingsViewport>({
    isMobile: false,
    isDesktop: true,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mobileMql = window.matchMedia("(max-width: 639px)");
    const desktopMql = window.matchMedia("(min-width: 1024px)");

    const sync = () => {
      setViewport({
        isMobile: mobileMql.matches,
        isDesktop: desktopMql.matches,
      });
    };

    sync();
    mobileMql.addEventListener("change", sync);
    desktopMql.addEventListener("change", sync);
    return () => {
      mobileMql.removeEventListener("change", sync);
      desktopMql.removeEventListener("change", sync);
    };
  }, []);

  return viewport;
}
