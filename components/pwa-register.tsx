"use client";

import { useEffect } from "react";

import { initPwaInstallListener } from "./install-prompt";

export function PwaRegister() {
  useEffect(() => {
    initPwaInstallListener();
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    // In development mode, proactively unregister any service workers to allow instant Next.js HMR/Fast Refresh
    if (process.env.NODE_ENV === "development") {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister();
        }
      });
      if ("caches" in window) {
        caches.keys().then((keys) => {
          for (const key of keys) {
            caches.delete(key);
          }
        });
      }
      return;
    }

    // Only register Service Worker in production
    if (
      globalThis.location.protocol === "https:" ||
      globalThis.location.hostname === "localhost" ||
      globalThis.location.hostname === "127.0.0.1"
    ) {
      navigator.serviceWorker
        .register("/sw.js")
        .catch((err) => {
          console.debug("PWA Service Worker registration handled:", err);
        });
    }
  }, []);

  return null;
}
