/**
 * Unique client identifier for browser session isolation.
 * Automatically generated and stored in browser localStorage.
 */

import { getMigratedLocalStorageItem } from "@/lib/common/storage";

const CLIENT_ID_KEY = "charterm:client-id";
const LEGACY_CLIENT_ID_KEY = "chat-lab:client-id";

export function getClientId(): string {
  if (typeof window === "undefined") {
    return "server";
  }

  try {
    let clientId = getMigratedLocalStorageItem(CLIENT_ID_KEY, LEGACY_CLIENT_ID_KEY);
    if (!clientId) {
      const randomSuffix =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
      clientId = `client_${randomSuffix}`;
      localStorage.setItem(CLIENT_ID_KEY, clientId);
    }
    return clientId;
  } catch {
    return "default_client";
  }
}
