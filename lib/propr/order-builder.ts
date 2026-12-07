import { randomBytes } from "node:crypto";
import { resolveProprAsset } from "./symbol-map";
import type {
  ProprCreateOrderInput,
  ProprOrderSide,
  ProprOrderType,
  ProprPositionSide,
  ProprTimeInForce,
} from "./types";

const CROCKFORD_BASE32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/**
 * Generates a valid 26-character Crockford Base32 ULID for Propr `intentId` / `orderGroupId`.
 */
export function generateUlid(nowMs = Date.now()): string {
  const chars = new Array<string>(26);
  let t = Math.max(0, Math.floor(nowMs));
  for (let i = 9; i >= 0; i--) {
    chars[i] = CROCKFORD_BASE32[t % 32]!;
    t = Math.floor(t / 32);
  }
  const bytes = randomBytes(10);
  // Encode 80 random bits into 16 base32 chars (5 bits each)
  let bitBuffer = 0;
  let bitsLeft = 0;
  let idx = 10;
  for (let b = 0; b < bytes.length && idx < 26; b++) {
    bitBuffer = (bitBuffer << 8) | bytes[b]!;
    bitsLeft += 8;
    while (bitsLeft >= 5 && idx < 26) {
      bitsLeft -= 5;
      chars[idx++] = CROCKFORD_BASE32[(bitBuffer >>> bitsLeft) & 31]!;
    }
  }
  while (idx < 26) {
    chars[idx++] = CROCKFORD_BASE32[0]!;
  }
  return chars.join("");
}

export type ProprUiOrderKind = "market" | "limit" | "chase";

export type ProprTpSlMode = "entire" | "risk_reward" | "partial";

export interface ProprConditionalLegInput {
  kind: "tp" | "sl";
  triggerPrice: number;
  limitPrice?: number | null;
  quantity: number;
}

export interface BuildProprOrderBatchInput {
  accountId: string;
  symbolOrAsset: string;
  orderKind: ProprUiOrderKind;
  side: ProprOrderSide;
  quantity: number;
  limitPrice?: number | null;
  markPrice?: number | null;
  timeInForce?: ProprTimeInForce;
  reduceOnly?: boolean;
  closePosition?: boolean;
  positionSide?: ProprPositionSide;
  positionId?: string | null;
  conditionalLegs?: ProprConditionalLegInput[];
  idGenerator?: () => string;
}

export interface ProprOrderBatchPayload {
  orderGroupId?: string;
  orders: ProprCreateOrderInput[];
}

export function formatProprNumber(value: number, maxDecimals = 8): string {
  if (!Number.isFinite(value)) return "0";
  const fixed = value.toFixed(maxDecimals);
  return fixed.replace(/\.?0+$/, "") || "0";
}

/**
 * Builds a Propr-compliant order batch (`POST /accounts/{accountId}/orders`):
 * - Uses unique ULID `intentId` per order.
 * - When `orders.length > 1`, attaches a top-level + per-order `orderGroupId` (ULID).
 * - Maps `chase` to a post-only `GTX` limit order anchored at the live mark price
 *   (or explicit limitPrice if provided) unless `reduceOnly` market/limit is chosen.
 * - Attaches `take_profit_*` / `stop_*` legs with `reduceOnly: true` and opposite side.
 */
export function buildProprOrderBatch(
  input: BuildProprOrderBatchInput,
): ProprOrderBatchPayload {
  const genId = input.idGenerator ?? generateUlid;
  const accountId = input.accountId.trim();
  if (!accountId) {
    throw new Error("Missing Propr accountId.");
  }

  const preset = resolveProprAsset(input.symbolOrAsset);
  const qty = Number(input.quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    throw new Error("Order quantity must be greater than zero.");
  }

  const reduceOnly = Boolean(input.reduceOnly);
  const closePosition = Boolean(input.closePosition && reduceOnly);
  // Propr / Hyperliquid requires `positionSide` to match the existing position being reduced:
  // closing/reducing a LONG position uses side="sell" + positionSide="long".
  const positionSide: ProprPositionSide =
    input.positionSide ??
    (reduceOnly
      ? input.side === "sell"
        ? "long"
        : "short"
      : input.side === "buy"
        ? "long"
        : "short");

  let entryType: ProprOrderType = "market";
  let entryPrice: string | undefined;
  let tif: ProprTimeInForce = input.timeInForce ?? "GTC";

  if (input.orderKind === "limit") {
    const px = Number(input.limitPrice);
    if (!Number.isFinite(px) || px <= 0) {
      throw new Error("Limit price must be greater than zero.");
    }
    entryType = "limit";
    entryPrice = formatProprNumber(px, Math.max(2, preset.priceDecimals + 2));
  } else if (input.orderKind === "chase") {
    const px = Number(input.limitPrice ?? input.markPrice);
    if (!Number.isFinite(px) || px <= 0) {
      throw new Error("Live mark price is required for Chase order.");
    }
    entryType = "limit";
    tif = "GTX";
    entryPrice = formatProprNumber(px, Math.max(2, preset.priceDecimals + 2));
  }

  const legs = (input.conditionalLegs ?? []).filter(
    (leg) =>
      Number.isFinite(leg.triggerPrice) &&
      leg.triggerPrice > 0 &&
      Number.isFinite(leg.quantity) &&
      leg.quantity > 0,
  );

  if (reduceOnly && legs.length > 0 && !input.positionId) {
    throw new Error("Cannot attach TP/SL legs to a Reduce Only order without a positionId.");
  }

  const hasGroup = legs.length > 0;
  const orderGroupId = hasGroup ? genId() : undefined;

  const entryOrder: ProprCreateOrderInput = {
    accountId,
    intentId: genId(),
    ...(orderGroupId ? { orderGroupId } : {}),
    exchange: "hyperliquid",
    productType: "perp",
    type: entryType,
    side: input.side,
    positionSide,
    timeInForce: entryType === "market" ? "IOC" : tif,
    asset: preset.asset,
    base: preset.base,
    quote: preset.quote,
    quantity: formatProprNumber(qty, 6),
    ...(entryPrice ? { price: entryPrice } : {}),
    reduceOnly,
    closePosition,
  };

  const exitSide: ProprOrderSide = input.side === "buy" ? "sell" : "buy";
  const conditionalOrders: ProprCreateOrderInput[] = legs.map((leg) =>
    mapConditionalLegToOrderInput({
      accountId,
      orderGroupId,
      preset,
      exitSide,
      positionSide,
      leg,
      intentId: genId(),
    }),
  );

  return {
    ...(orderGroupId ? { orderGroupId } : {}),
    orders: [entryOrder, ...conditionalOrders],
  };
}

function mapConditionalLegToOrderInput(params: {
  accountId: string;
  orderGroupId?: string;
  preset: ReturnType<typeof resolveProprAsset>;
  exitSide: ProprOrderSide;
  positionSide: ProprPositionSide;
  leg: ProprConditionalLegInput;
  intentId: string;
}): ProprCreateOrderInput {
  const { accountId, orderGroupId, preset, exitSide, positionSide, leg, intentId } = params;
  const hasLimit = leg.limitPrice != null && Number.isFinite(leg.limitPrice) && leg.limitPrice > 0;
  const type: ProprOrderType =
    leg.kind === "tp"
      ? hasLimit
        ? "take_profit_limit"
        : "take_profit_market"
      : hasLimit
        ? "stop_limit"
        : "stop_market";

  const priceDec = Math.max(2, preset.priceDecimals + 2);
  return {
    accountId,
    intentId,
    ...(orderGroupId ? { orderGroupId } : {}),
    exchange: "hyperliquid",
    productType: "perp",
    type,
    side: exitSide,
    positionSide,
    timeInForce: "GTC",
    asset: preset.asset,
    base: preset.base,
    quote: preset.quote,
    quantity: formatProprNumber(leg.quantity, 6),
    triggerPrice: formatProprNumber(leg.triggerPrice, priceDec),
    ...(hasLimit ? { price: formatProprNumber(leg.limitPrice!, priceDec) } : {}),
    reduceOnly: true,
    closePosition: false,
  };
}

export interface BuildProprPositionTpSlInput {
  accountId: string;
  symbolOrAsset: string;
  positionSide: ProprPositionSide;
  quantity: number;
  tpPrice?: number | null;
  slPrice?: number | null;
  conditionalLegs?: ProprConditionalLegInput[];
  idGenerator?: () => string;
}

/**
 * Builds standalone `reduceOnly` conditional orders (`take_profit_*` / `stop_*`)
 * to attach or replace Entire, Risk/Reward, or Partial TP/SL legs on an already-open Propr position.
 */
export function buildProprPositionTpSlBatch(
  input: BuildProprPositionTpSlInput,
): ProprOrderBatchPayload {
  const genId = input.idGenerator ?? generateUlid;
  const accountId = input.accountId.trim();
  if (!accountId) {
    throw new Error("Missing Propr accountId.");
  }

  const qty = Number(input.quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    throw new Error("Position quantity must be greater than zero.");
  }

  const preset = resolveProprAsset(input.symbolOrAsset);
  const exitSide: ProprOrderSide = input.positionSide === "long" ? "sell" : "buy";

  const resolvedLegs: ProprConditionalLegInput[] =
    input.conditionalLegs !== undefined
      ? input.conditionalLegs.filter(
          (leg) =>
            Number.isFinite(leg.triggerPrice) &&
            leg.triggerPrice > 0 &&
            Number.isFinite(leg.quantity) &&
            leg.quantity > 0,
        )
      : [
          ...(input.tpPrice != null && Number.isFinite(input.tpPrice) && input.tpPrice > 0
            ? [{ kind: "tp" as const, triggerPrice: input.tpPrice, quantity: qty }]
            : []),
          ...(input.slPrice != null && Number.isFinite(input.slPrice) && input.slPrice > 0
            ? [{ kind: "sl" as const, triggerPrice: input.slPrice, quantity: qty }]
            : []),
        ];

  const hasGroup = resolvedLegs.length > 1;
  const orderGroupId = hasGroup ? genId() : undefined;

  const orders = resolvedLegs.map((leg) =>
    mapConditionalLegToOrderInput({
      accountId,
      orderGroupId,
      preset,
      exitSide,
      positionSide: input.positionSide,
      leg,
      intentId: genId(),
    }),
  );

  return {
    ...(orderGroupId ? { orderGroupId } : {}),
    orders,
  };
}
