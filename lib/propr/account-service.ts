import { createProprClient } from "./client";
import {
  deriveProprLiveMetrics,
  filterOpenProprPositions,
  resolveProprLocalizedText,
  toFiniteNumber,
} from "./metrics";
import { loadProprCredentials } from "./runtime-config";
import { resetProprTransportCache } from "./transport";
import type {
  ProprAccountKind,
  ProprAccountSummary,
  ProprBookAccountIssuance,
  ProprChallengeAttempt,
  ProprDailyMetrics,
  ProprDrawdownType,
  ProprHealthServices,
  ProprLeverageLimits,
  ProprOrder,
  ProprPortfolioSnapshot,
  ProprPosition,
  ProprTrade,
  ProprUserProfile,
} from "./types";

const SNAPSHOT_TTL_MS = 5_000;
const METADATA_TTL_MS = 60_000;

interface CachedSnapshotEntry {
  snapshot: ProprPortfolioSnapshot;
  expiresAt: number;
}

interface CachedMetadataEntry {
  health: ProprHealthServices | null;
  user: ProprUserProfile;
  leverageLimits: ProprLeverageLimits;
  expiresAt: number;
}

const snapshotCache = new Map<string, CachedSnapshotEntry>();
const inFlightSnapshots = new Map<string, Promise<ProprPortfolioSnapshot>>();
let lastResolvedAccountId: string | null = null;
let metadataCache: CachedMetadataEntry | null = null;

export function clearProprSnapshotCache(): void {
  snapshotCache.clear();
  inFlightSnapshots.clear();
  lastResolvedAccountId = null;
  metadataCache = null;
  resetProprTransportCache();
}

export { resolveProprLocalizedText };

function normalizeDrawdownType(raw?: string | null): ProprDrawdownType {
  return raw?.toLowerCase() === "trailing" ? "trailing" : "static";
}

function mapIssuanceToSummary(item: ProprBookAccountIssuance): ProprAccountSummary | null {
  const acc = item.account;
  const accountId = item.accountId || acc?.accountId;
  if (!accountId) return null;

  const rawType = (item.type || acc?.type || "b_book").toLowerCase();
  const kind: ProprAccountKind = rawType === "a_book" ? "funded_a_book" : "funded_b_book";
  const initialBalance = toFiniteNumber(item.initialBalance ?? item.startingBalance ?? acc?.balance, 0);
  const balance = toFiniteNumber(acc?.balance, initialBalance);

  return {
    accountId,
    kind,
    status: resolveProprLocalizedText(item.status, "active"),
    label: resolveProprLocalizedText(
      acc?.label,
      kind === "funded_a_book" ? "Funded A-Book" : "Funded B-Book",
    ),
    slug: kind,
    phaseName: kind === "funded_a_book" ? "A-Book Funded" : "B-Book Funded",
    exchange: resolveProprLocalizedText(acc?.exchange, "hyperliquid"),
    currency: resolveProprLocalizedText(acc?.currency, "USDC"),
    initialBalance,
    phaseStartingBalance: toFiniteNumber(item.startingBalance, initialBalance),
    balance,
    highWaterMark: toFiniteNumber(acc?.highWaterMark, Math.max(initialBalance, balance)),
    crossPositionMargin: toFiniteNumber(acc?.crossPositionMargin, 0),
    crossOrderMargin: toFiniteNumber(acc?.crossOrderMargin, 0),
    isolatedPositionMargin: toFiniteNumber(acc?.isolatedPositionMargin, 0),
    isolatedOrderMargin: toFiniteNumber(acc?.isolatedOrderMargin, 0),
    drawdownType: normalizeDrawdownType(item.drawdownType),
    maxDrawdownPercent: toFiniteNumber(item.maxDrawdownPercent, 6),
    maxDailyLossPercent: toFiniteNumber(item.maxDailyLossPercent, 3),
    profitTargetPercent: null,
    profitSplitPercent: item.profitSplitPercent != null ? toFiniteNumber(item.profitSplitPercent, 80) : 80,
    kycRequired: true,
    startedAt: item.createdAt ?? acc?.createdAt ?? null,
    updatedAt: acc?.updatedAt ?? item.updatedAt ?? null,
  };
}

function mapAttemptToSummary(item: ProprChallengeAttempt): ProprAccountSummary | null {
  const acc = item.account;
  const accountId = item.accountId || acc?.accountId;
  if (!accountId) return null;

  const activeAttemptPhase =
    item.phases?.find((p) => p.attemptPhaseId === item.currentPhaseId) ??
    item.phases?.find((p) => p.status === "active") ??
    item.phases?.[0];

  const phaseConfig =
    item.challenge?.phases?.find((p) => p.phaseId === activeAttemptPhase?.phaseId) ??
    item.challenge?.phases?.find((p) => p.order === activeAttemptPhase?.order) ??
    item.challenge?.phases?.[0];

  const initialBalance = toFiniteNumber(
    item.challenge?.initialBalance ?? activeAttemptPhase?.startingBalance ?? acc?.balance,
    0,
  );
  const phaseStartingBalance = toFiniteNumber(
    activeAttemptPhase?.startingBalance,
    initialBalance,
  );
  const balance = toFiniteNumber(acc?.balance, initialBalance);

  const resolvedLabel =
    resolveProprLocalizedText(acc?.label) ||
    resolveProprLocalizedText(item.challenge?.name) ||
    "Propr Challenge";
  const resolvedPhaseName = resolveProprLocalizedText(
    phaseConfig?.name,
    `Phase ${activeAttemptPhase?.order ?? 1}`,
  );
  const resolvedSlug = resolveProprLocalizedText(item.challenge?.slug) || null;

  return {
    accountId,
    kind: "challenge",
    status: resolveProprLocalizedText(item.status, "active"),
    label: resolvedLabel,
    slug: resolvedSlug,
    phaseName: resolvedPhaseName,
    exchange:
      resolveProprLocalizedText(acc?.exchange) ||
      resolveProprLocalizedText(item.challenge?.exchange) ||
      "hyperliquid",
    currency:
      resolveProprLocalizedText(acc?.currency) ||
      resolveProprLocalizedText(item.challenge?.currency) ||
      "USDC",
    initialBalance,
    phaseStartingBalance,
    balance,
    highWaterMark: toFiniteNumber(acc?.highWaterMark, Math.max(initialBalance, balance)),
    crossPositionMargin: toFiniteNumber(acc?.crossPositionMargin, 0),
    crossOrderMargin: toFiniteNumber(acc?.crossOrderMargin, 0),
    isolatedPositionMargin: toFiniteNumber(acc?.isolatedPositionMargin, 0),
    isolatedOrderMargin: toFiniteNumber(acc?.isolatedOrderMargin, 0),
    drawdownType: normalizeDrawdownType(phaseConfig?.drawdownType),
    maxDrawdownPercent: toFiniteNumber(phaseConfig?.maxDrawdownPercent, 6),
    maxDailyLossPercent: toFiniteNumber(phaseConfig?.maxDailyLossPercent, 3),
    profitTargetPercent:
      phaseConfig?.profitTargetPercent != null
        ? toFiniteNumber(phaseConfig.profitTargetPercent, 10)
        : null,
    profitSplitPercent: null,
    kycRequired: false,
    startedAt: item.startedAt ?? item.createdAt ?? null,
    updatedAt: acc?.updatedAt ?? item.updatedAt ?? null,
  };
}

function sortAccountsByPriority(accounts: ProprAccountSummary[]): ProprAccountSummary[] {
  const rank = (a: ProprAccountSummary): number => {
    const isActive = a.status.toLowerCase() === "active";
    const isFunded = a.kind === "funded_a_book" || a.kind === "funded_b_book";
    if (isFunded && isActive) return 0;
    if (!isFunded && isActive) return 1;
    if (isFunded) return 2;
    return 3;
  };
  return [...accounts].sort((a, b) => rank(a) - rank(b));
}

const DEFAULT_LEVERAGE_LIMITS: ProprLeverageLimits = {
  defaults: { crypto: 2, equity: 4, pre_ipo: 4, index: 5, commodity: 5, fx: 25 },
  overrides: {
    BTC: 10,
    ETH: 10,
    SOL: 10,
    "xyz:SP500": 10,
    "xyz:XYZ100": 10,
    "xyz:GOLD": 8,
    "xyz:SILVER": 8,
    "xyz:CL": 8,
    "xyz:BRENTOIL": 8,
  },
};

export async function fetchProprSnapshot(opts?: {
  accountId?: string | null;
  forceRefresh?: boolean;
  liveMarks?: Record<string, number>;
}): Promise<ProprPortfolioSnapshot> {
  const creds = loadProprCredentials();
  if (!creds) {
    return {
      configured: false,
      fetchedAt: Date.now(),
      stale: false,
      env: "live",
      health: null,
      user: null,
      accounts: [],
      selectedAccountId: null,
      selectedAccount: null,
      dailyMetrics: null,
      leverageLimits: DEFAULT_LEVERAGE_LIMITS,
      openPositions: [],
      closedPositions: [],
      openOrders: [],
      recentOrders: [],
      trades: [],
      derivedPositions: [],
      derivedRisk: null,
      marks: {},
      error: null,
    };
  }

  const cacheKey = opts?.accountId?.trim() || "__default__";
  const cached = snapshotCache.get(cacheKey);
  if (!opts?.forceRefresh && cached && cached.expiresAt > Date.now()) {
    return cached.snapshot;
  }

  const forceKey = `${cacheKey}:force`;
  const stdKey = `${cacheKey}:std`;
  const existingInFlight = opts?.forceRefresh
    ? inFlightSnapshots.get(forceKey)
    : (inFlightSnapshots.get(forceKey) ?? inFlightSnapshots.get(stdKey));
  if (existingInFlight) {
    return existingInFlight;
  }

  const inFlightKey = opts?.forceRefresh ? forceKey : stdKey;
  const runPromise = (async (): Promise<ProprPortfolioSnapshot> => {
    const client = createProprClient(creds);
    const requestedId = opts?.accountId?.trim() || null;
    const speculativeId = requestedId ?? lastResolvedAccountId;

    try {
      const validMeta =
        metadataCache && metadataCache.expiresAt > Date.now() ? metadataCache : null;

      // Fire global + metadata (when stale) AND per-account fetches (requested or last-known ID)
      // in a single parallel burst instead of waiting for 2 sequential round-trips.
      const metaPromises = validMeta
        ? null
        : Promise.allSettled([
            client.getHealthServices(),
            client.getUserMe(),
            client.getEffectiveLeverageLimits(),
          ]);
      const accountsPromises = Promise.allSettled([
        client.listBookAccountIssuances(),
        client.listChallengeAttempts(),
      ]);
      const preAccountPromises = speculativeId
        ? Promise.allSettled([
            client.getDailyMetrics(speculativeId),
            client.getPositions(speculativeId, { limit: 100 }),
            client.getOrders(speculativeId, { limit: 50 }),
            client.getTrades(speculativeId, { limit: 100 }),
          ])
        : null;

      const [metaSettled, [issuancesRes, attemptsRes], preAccountSettled] = await Promise.all([
        metaPromises,
        accountsPromises,
        preAccountPromises,
      ]);

      let health: ProprHealthServices | null;
      let user: ProprUserProfile;
      let leverageLimits: ProprLeverageLimits;

      if (metaSettled) {
        const [healthRes, userRes, leverageRes] = metaSettled;
        if (userRes.status === "rejected") {
          throw userRes.reason;
        }
        health = healthRes.status === "fulfilled" ? healthRes.value : null;
        user = userRes.value;
        leverageLimits =
          leverageRes.status === "fulfilled" ? leverageRes.value : DEFAULT_LEVERAGE_LIMITS;
        metadataCache = {
          health,
          user,
          leverageLimits,
          expiresAt: Date.now() + METADATA_TTL_MS,
        };
      } else {
        health = validMeta!.health;
        user = validMeta!.user;
        leverageLimits = validMeta!.leverageLimits;
      }

      const fundedAccounts =
        issuancesRes.status === "fulfilled"
          ? (issuancesRes.value.data ?? [])
              .map(mapIssuanceToSummary)
              .filter((x): x is ProprAccountSummary => x !== null)
          : [];
      const challengeAccounts =
        attemptsRes.status === "fulfilled"
          ? (attemptsRes.value.data ?? [])
              .map(mapAttemptToSummary)
              .filter((x): x is ProprAccountSummary => x !== null)
          : [];

      const dedupMap = new Map<string, ProprAccountSummary>();
      for (const acc of [...fundedAccounts, ...challengeAccounts]) {
        if (!dedupMap.has(acc.accountId)) {
          dedupMap.set(acc.accountId, acc);
        }
      }
      const accounts = sortAccountsByPriority(Array.from(dedupMap.values()));

      const selectedAccount =
        (requestedId ? accounts.find((a) => a.accountId === requestedId) : undefined) ??
        accounts[0] ??
        null;

      if (selectedAccount && !requestedId) {
        lastResolvedAccountId = selectedAccount.accountId;
      }

      let dailyMetrics: ProprDailyMetrics | null = null;
      let allPositions: ProprPosition[] = [];
      let recentOrders: ProprOrder[] = [];
      let trades: ProprTrade[] = [];

      if (selectedAccount) {
        const accountTuple =
          preAccountSettled && selectedAccount.accountId === speculativeId
            ? preAccountSettled
            : await Promise.allSettled([
                client.getDailyMetrics(selectedAccount.accountId),
                client.getPositions(selectedAccount.accountId, { limit: 100 }),
                client.getOrders(selectedAccount.accountId, { limit: 50 }),
                client.getTrades(selectedAccount.accountId, { limit: 100 }),
              ]);
        const [dailyRes, posRes, ordRes, tradeRes] = accountTuple;

        if (dailyRes.status === "fulfilled") dailyMetrics = dailyRes.value;
        if (posRes.status === "fulfilled") allPositions = posRes.value.data ?? [];
        if (ordRes.status === "fulfilled") recentOrders = ordRes.value.data ?? [];
        if (tradeRes.status === "fulfilled") trades = tradeRes.value.data ?? [];
      }

      const openPositions = filterOpenProprPositions(allPositions);
      const openPosIds = new Set(openPositions.map((p) => p.positionId));
      const closedPositions = allPositions.filter((p) => !openPosIds.has(p.positionId));
      const openOrders = recentOrders.filter(
        (o) => o.status === "open" || o.status === "pending" || o.status === "partially_filled",
      );

      const marks: Record<string, number> = { ...(opts?.liveMarks ?? {}) };
      for (const pos of allPositions) {
        const mp = toFiniteNumber(pos.markPrice, 0);
        if (mp > 0 && marks[pos.asset] == null) {
          marks[pos.asset] = mp;
        }
      }

      const derived = selectedAccount
        ? deriveProprLiveMetrics({
            account: selectedAccount,
            positions: openPositions,
            dailyMetrics,
            marks,
          })
        : { positions: [], risk: null };

      const snapshot: ProprPortfolioSnapshot = {
        configured: true,
        fetchedAt: Date.now(),
        stale: false,
        env: creds.env,
        health,
        user,
        accounts,
        selectedAccountId: selectedAccount?.accountId ?? null,
        selectedAccount,
        dailyMetrics,
        leverageLimits,
        openPositions,
        closedPositions,
        openOrders,
        recentOrders,
        trades,
        derivedPositions: derived.positions,
        derivedRisk: derived.risk,
        marks,
        error: null,
      };

      snapshotCache.set(cacheKey, {
        snapshot,
        expiresAt: Date.now() + SNAPSHOT_TTL_MS,
      });
      if (selectedAccount) {
        snapshotCache.set(selectedAccount.accountId, {
          snapshot,
          expiresAt: Date.now() + SNAPSHOT_TTL_MS,
        });
      }

      return snapshot;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (cached) {
        return {
          ...cached.snapshot,
          stale: true,
          error: message,
        };
      }
      throw err;
    }
  })();

  inFlightSnapshots.set(inFlightKey, runPromise);
  try {
    return await runPromise;
  } finally {
    if (inFlightSnapshots.get(inFlightKey) === runPromise) {
      inFlightSnapshots.delete(inFlightKey);
    }
  }
}
