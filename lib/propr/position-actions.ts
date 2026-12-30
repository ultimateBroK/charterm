import type { ProprAssetPreset } from "./symbol-map";

/** The order gateway serializes quantities to six decimals. Round down to whole steps. */
export function partialCloseQuantity(
  quantity: number,
  percent: number,
  { minQuantity, qtyStep }: Pick<ProprAssetPreset, "minQuantity" | "qtyStep">,
): number | null {
  const total = Math.round(quantity * 1e6);
  const step = Math.round(qtyStep * 1e6);
  const min = Math.ceil(minQuantity * 1e6);
  if (!Number.isSafeInteger(total) || !(step > 0 && min > 0) || total % step !== 0) return null;
  const size = Math.floor((total * percent) / (100 * step)) * step;
  return size >= min && total - size >= min ? size / 1e6 : null;
}

export type ProprExitCosts = {
  paidFees: number;
  funding: number;
  takerRate: number;
};

export function proprNetPnl(gross: number, exitNotional: number, costs: ProprExitCosts) {
  return gross + costs.funding - costs.paidFees - exitNotional * costs.takerRate;
}

/** A stop-market exit pays taker fees on its own fill price, not on entry or mark. */
export function proprBreakEvenPrice(
  long: boolean,
  entry: number,
  quantity: number,
  decimals: number,
  costs: ProprExitCosts,
): number | null {
  const { paidFees, funding, takerRate } = costs;
  if (![entry, quantity, paidFees, funding, takerRate].every(Number.isFinite) ||
      entry <= 0 || quantity <= 0 || paidFees < 0 || takerRate < 0 || takerRate >= 1 ||
      !Number.isInteger(decimals) || decimals < 0 || decimals > 12) return null;
  const dir = long ? 1 : -1;
  // dir * qty * (exit - entry) + funding - paidFees - qty * exit * takerRate = 0
  const raw = (entry + dir * (paidFees - funding) / quantity) / (1 - dir * takerRate);
  const scale = 10 ** decimals;
  const ticks = raw * scale;
  // Avoid a spurious extra tick at exact decimal boundaries.
  const nearest = Math.round(ticks);
  const rounded = Math.abs(ticks - nearest) <= 4 * Number.EPSILON * Math.abs(ticks)
    ? nearest : long ? Math.ceil(ticks) : Math.floor(ticks);
  return Number.isSafeInteger(rounded) && rounded > 0 ? rounded / scale : null;
}

export function canMoveToBreakEven(long: boolean, target: number | null, mark: number, stops: number[]) {
  if (target === null || ![target, mark].every((price) => Number.isFinite(price) && price > 0)) return false;
  return (long ? mark > target : mark < target) &&
    stops.every((stop) => stop === 0 || (long ? stop < target : stop > target));
}
