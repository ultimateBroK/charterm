"use client";

import { useState, useEffect } from "react";
import type { Mt5AccountSummary } from "./types";

export type Mt5ConnectionStatus = {
  isConnected: boolean;
  pingMs?: number;
  account: Mt5AccountSummary | null;
};

export function useMt5Connection(): Mt5ConnectionStatus {
  const [status, setStatus] = useState<Mt5ConnectionStatus>({
    isConnected: false,
    pingMs: undefined,
    account: null,
  });

  useEffect(() => {
    let cancelled = false;

    async function checkConnection() {
      const start = performance.now();
      try {
        const res = await fetch("/api/mt5/account");
        const elapsed = Math.round(performance.now() - start);

        if (!cancelled) {
          if (res.ok) {
            const data = await res.json();
            setStatus({
              isConnected: data.connected !== false,
              pingMs: elapsed,
              account: data.account ?? null,
            });
          } else {
            setStatus({
              isConnected: false,
              pingMs: undefined,
              account: null,
            });
          }
        }
      } catch {
        if (!cancelled) {
          setStatus({
            isConnected: false,
            pingMs: undefined,
            account: null,
          });
        }
      }
    }

    checkConnection();
    const interval = setInterval(checkConnection, 10000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return status;
}
