export interface OrderIntentConditionalLeg {
  kind: string;
  triggerPrice: number;
  limitPrice?: number | null;
  quantity: number;
}

export interface OrderIntentSignaturePayload {
  accountId: string;
  symbol: string;
  orderKind: string;
  side: string;
  quantity: number;
  limitPrice: number | null;
  reduceOnly: boolean;
  closePosition: boolean;
  timeInForce?: string | null;
  positionSide?: string | null;
  positionId?: string | null;
  conditionalLegs?: readonly OrderIntentConditionalLeg[];
}

export interface PendingOrderIntent {
  sig: string;
  key: string;
}

function normalizeNumber(value: number | null | undefined): string | null {
  if (value == null) return null;
  if (!Number.isFinite(value)) return "NON_FINITE";
  const clean = value === 0 ? 0 : value;
  return clean.toFixed(12);
}

function normalizeOptionalString(value: string | null | undefined, lowercase: boolean): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return lowercase ? trimmed.toLowerCase() : trimmed;
}

export function createOrderIntentKey(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `ord_${globalThis.crypto.randomUUID()}`;
  }
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `ord_${hex}`;
  }
  return `ord_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function buildOrderIntentSignature(payload: OrderIntentSignaturePayload): string {
  const legs = (payload.conditionalLegs ?? [])
    .map((leg) => ({
      kind: leg.kind.trim().toLowerCase(),
      triggerPrice: normalizeNumber(leg.triggerPrice),
      limitPrice: normalizeNumber(leg.limitPrice ?? null),
      quantity: normalizeNumber(leg.quantity),
    }))
    .sort((a, b) => {
      const ak = `${a.kind}|${a.triggerPrice ?? ""}|${a.limitPrice ?? ""}|${a.quantity ?? ""}`;
      const bk = `${b.kind}|${b.triggerPrice ?? ""}|${b.limitPrice ?? ""}|${b.quantity ?? ""}`;
      return ak < bk ? -1 : ak > bk ? 1 : 0;
    });

  return JSON.stringify({
    accountId: payload.accountId.trim(),
    symbol: payload.symbol.trim().toUpperCase(),
    orderKind: payload.orderKind.trim().toLowerCase(),
    side: payload.side.trim().toLowerCase(),
    quantity: normalizeNumber(payload.quantity),
    limitPrice: normalizeNumber(payload.limitPrice),
    reduceOnly: Boolean(payload.reduceOnly),
    closePosition: Boolean(payload.closePosition),
    timeInForce: normalizeOptionalString(payload.timeInForce, true),
    positionSide: normalizeOptionalString(payload.positionSide, true),
    positionId: normalizeOptionalString(payload.positionId, false),
    conditionalLegs: legs,
  });
}

export function resolveOrderIntentKey(
  pending: PendingOrderIntent | null,
  sig: string,
  createKey: () => string = createOrderIntentKey,
): PendingOrderIntent {
  if (pending && pending.sig === sig && pending.key) {
    return pending;
  }
  return { sig, key: createKey() };
}
