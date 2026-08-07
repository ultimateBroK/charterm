"use client";

import { useEffect } from "react";

export function PwaRegister() {
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      (globalThis.location.protocol === "https:" ||
        globalThis.location.hostname === "localhost" ||
        globalThis.location.hostname === "127.0.0.1")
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
