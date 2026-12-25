import type { QueryClient } from "@tanstack/react-query";
import type { ProprPortfolioSnapshot } from "./types";

export const PROPR_CONFIG_CHANGED = "charterm:propr-config-changed";

export function proprAccountUrl(accountId?: string | null) {
  return accountId
    ? `/api/propr/account?accountId=${encodeURIComponent(accountId)}`
    : "/api/propr/account";
}

// Keep one cache entry per account, including when the caller requests a server refresh.
export async function readProprAccount(
  client: QueryClient | undefined,
  accountId?: string | null,
  { force = false, staleTime = 0 } = {},
) {
  const url = proprAccountUrl(accountId);
  const queryFn = async () => {
    const suffix = accountId ? "&force=1" : "?force=1";
    const res = await fetch(force ? url + suffix : url);
    if (!res.ok) throw new Error(`Propr HTTP ${res.status}`);
    const data = (await res.json()) as ProprPortfolioSnapshot & { ok?: boolean };
    if (!data.ok) throw new Error("Invalid Propr account response");
    return data;
  };
  return client
    ? client.fetchQuery({ queryKey: [url], queryFn, retry: false, staleTime: force ? 0 : staleTime })
    : queryFn();
}
