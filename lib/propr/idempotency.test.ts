import { describe, expect, test } from "bun:test";
import {
  buildOrderIntentSignature,
  createOrderIntentKey,
  resolveOrderIntentKey,
  type PendingOrderIntent,
} from "./idempotency";

const BASE_PAYLOAD = {
  accountId: "acc-1",
  symbol: "XAUUSD",
  orderKind: "limit",
  side: "buy",
  quantity: 0.1,
  limitPrice: 2650.0,
  reduceOnly: false,
  closePosition: false,
};

describe("propr order idempotency helpers", () => {
  test("createOrderIntentKey returns unique non-empty keys within 128 chars", () => {
    const k1 = createOrderIntentKey();
    const k2 = createOrderIntentKey();
    expect(k1.length).toBeGreaterThan(8);
    expect(k1.length).toBeLessThanOrEqual(128);
    expect(k1).not.toBe(k2);
  });

  test("same intent signature reuses the same key across retries/double-clicks", () => {
    let seq = 0;
    const nextKey = () => `ord_test_${++seq}`;

    const sig1 = buildOrderIntentSignature(BASE_PAYLOAD);
    const sig2 = buildOrderIntentSignature({
      ...BASE_PAYLOAD,
      accountId: " acc-1 ",
      symbol: "xauusd",
      orderKind: "LIMIT",
      side: "BUY",
    });
    expect(sig1).toBe(sig2);

    const first = resolveOrderIntentKey(null, sig1, nextKey);
    const retry = resolveOrderIntentKey(first, sig2, nextKey);
    expect(retry.key).toBe(first.key);
    expect(seq).toBe(1);
  });

  test("changing order parameters rotates to a new key", () => {
    let seq = 0;
    const nextKey = () => `ord_test_${++seq}`;
    const baseSig = buildOrderIntentSignature(BASE_PAYLOAD);
    const pending: PendingOrderIntent = resolveOrderIntentKey(null, baseSig, nextKey);

    const mutations = [
      { ...BASE_PAYLOAD, side: "sell" },
      { ...BASE_PAYLOAD, quantity: 0.2 },
      { ...BASE_PAYLOAD, limitPrice: 2651.0 },
      { ...BASE_PAYLOAD, accountId: "acc-2" },
      { ...BASE_PAYLOAD, symbol: "BTCUSD" },
      { ...BASE_PAYLOAD, orderKind: "market", limitPrice: null },
      { ...BASE_PAYLOAD, reduceOnly: true },
      { ...BASE_PAYLOAD, closePosition: true },
      { ...BASE_PAYLOAD, timeInForce: "IOC" },
      { ...BASE_PAYLOAD, positionId: "pos-9" },
      {
        ...BASE_PAYLOAD,
        conditionalLegs: [{ kind: "sl", triggerPrice: 2620, limitPrice: null, quantity: 0.1 }],
      },
    ];

    for (const mutated of mutations) {
      const nextSig = buildOrderIntentSignature(mutated);
      expect(nextSig).not.toBe(baseSig);
      const rotated = resolveOrderIntentKey(pending, nextSig, nextKey);
      expect(rotated.key).not.toBe(pending.key);
    }
  });

  test("clearing pending intent after success issues a new key for next fresh trade", () => {
    let seq = 0;
    const nextKey = () => `ord_test_${++seq}`;
    const sig = buildOrderIntentSignature(BASE_PAYLOAD);

    const first = resolveOrderIntentKey(null, sig, nextKey);
    const afterSuccessCleared: PendingOrderIntent | null = null;
    const secondTrade = resolveOrderIntentKey(afterSuccessCleared, sig, nextKey);
    expect(secondTrade.key).not.toBe(first.key);
    expect(seq).toBe(2);
  });

  test("conditionalLegs ordering and case normalize identically", () => {
    const tp = { kind: "tp", triggerPrice: 2700, limitPrice: null, quantity: 0.1 };
    const sl = { kind: "sl", triggerPrice: 2620, limitPrice: 2619, quantity: 0.1 };
    const s1 = buildOrderIntentSignature({
      ...BASE_PAYLOAD,
      timeInForce: "gtc",
      conditionalLegs: [tp, sl],
    });
    const s2 = buildOrderIntentSignature({
      ...BASE_PAYLOAD,
      timeInForce: "GTC",
      conditionalLegs: [{ ...sl, kind: "SL" }, tp],
    });
    expect(s1).toBe(s2);
  });
});
