// Minimal Service Worker to enable PWA WebAPK app installation on Chrome & Firefox Android
const CACHE_NAME = "chart-lab-v1";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  // Default network fetch handler
});
