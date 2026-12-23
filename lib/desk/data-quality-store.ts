import { useSyncExternalStore } from "react";
import type { FeedAgeBasis, FeedStatus } from "@/lib/desk/types";

export interface DataQualitySnapshot {
  symbol: string;
  feedSource: string;
  status: FeedStatus;
  ageMs: number | null;
  ageBasis: FeedAgeBasis;
  chartPrice: number;
  brokerPrice: number | null;
  decimals: number;
  barCount: number;
  expectedMinBars: number;
  uiRxLagMs: number | null;
}

type Listener = () => void;

let currentSnapshot: DataQualitySnapshot | null = null;
const listeners = new Set<Listener>();

function snapshotsEqual(
  a: DataQualitySnapshot | null,
  b: DataQualitySnapshot | null,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.symbol === b.symbol &&
    a.feedSource === b.feedSource &&
    a.status === b.status &&
    a.ageMs === b.ageMs &&
    a.ageBasis === b.ageBasis &&
    a.chartPrice === b.chartPrice &&
    a.brokerPrice === b.brokerPrice &&
    a.decimals === b.decimals &&
    a.barCount === b.barCount &&
    a.expectedMinBars === b.expectedMinBars &&
    a.uiRxLagMs === b.uiRxLagMs
  );
}

export function publishDataQualitySnapshot(
  next: DataQualitySnapshot | null,
): void {
  if (snapshotsEqual(currentSnapshot, next)) return;
  currentSnapshot = next;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getClientSnapshot(): DataQualitySnapshot | null {
  return currentSnapshot;
}

function getServerSnapshot(): DataQualitySnapshot | null {
  return null;
}

export function useDataQualitySnapshot(): DataQualitySnapshot | null {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}

export function isDataQualityAbnormal(snap: {
  status: FeedStatus;
  barCount: number;
  expectedMinBars: number;
}): boolean {
  if (
    snap.status === "DELAYED" ||
    snap.status === "FALLBACK" ||
    snap.status === "STALE" ||
    snap.status === "DISCONNECTED"
  ) {
    return true;
  }
  return snap.barCount > 0 && snap.barCount < snap.expectedMinBars;
}

export function formatFeedAge(ageMs: number | null): string {
  if (ageMs === null || !Number.isFinite(ageMs)) return "—";
  const clamped = Math.max(0, Math.round(ageMs));
  if (clamped < 1_000) return `${clamped}ms`;
  if (clamped < 60_000) return `${(clamped / 1_000).toFixed(1)}s`;
  return `${Math.round(clamped / 60_000)}m`;
}

export function formatFeedBasisLabel(basis: FeedAgeBasis): string {
  switch (basis) {
    case "vendor_ts":
      return "vendor";
    case "server_rx":
      return "server rx";
    case "none":
      return "no tick";
  }
}

export function formatBrokerDelta(
  chartPrice: number,
  brokerPrice: number | null,
  decimals: number,
): string | null {
  if (
    brokerPrice === null ||
    !Number.isFinite(brokerPrice) ||
    brokerPrice <= 0 ||
    !Number.isFinite(chartPrice) ||
    chartPrice <= 0
  ) {
    return null;
  }
  const delta = brokerPrice - chartPrice;
  const sign = delta >= 0 ? "+" : "";
  return `${sign}${delta.toFixed(decimals)}`;
}

export function formatShortFeedLabel(feedSource: string): string {
  const norm = feedSource.trim().toUpperCase();
  if (!norm) return "FEED";
  if (norm.includes("GATE")) return "GATE";
  if (norm.includes("PROPR")) return "PROPR";
  if (norm.includes("MT5")) return "MT5";
  return norm.split("-")[0] || norm;
}
