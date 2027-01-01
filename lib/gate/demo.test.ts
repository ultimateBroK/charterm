import { test, expect } from "bun:test";
import {
  adaptDemo,
  demoBreakEvenTicks,
  canSetDemoBreakEven,
  demoLotPresets,
  demoMaxLot,
  feeCents,
  formatDemoSymbol,
  gateDemoFeedSource,
  mapDemoSymbolBetweenMarkets,
  scaled,
  contractCents,
  estimateDemoLiqPrice,
  formatCountdown,
  lotSizeFromUsd,
  overnight,
  leverage,
  type Spec,
  type Snapshot,
} from "./demo";

test("Gate decimal entry never accepts more precision than supported", () => {
  expect(scaled("0,01")).toBe(1);
  expect(scaled("1.09825", 5)).toBe(109825);
  for (const s of ["NaN", "0.005", "-1", "1e4", "3."])
    expect(scaled(s)).toBe(0);
});
test("demo terminal reconciles backend cents, MT5-style gross and signed costs", () => {
  const t = 1798397641632;
  const p = {
    id: 1,
    symbol: "XAUUSD",
    entry: 363678,
    side: "buy",
    size: 10,
    sl: 363000,
    tp: null,
    fee: 60,
    opened: t,
    swap: -615,
  };
  const data = {
    account: {
      positions: [p],
      history: [{ ...p, closed: t, gross: 250, exit: 363703 }],
      pending: [{ ...p, limit: 363500, placed: t }],
      initial: 1000000,
      leverage: 100,
    },
    spec: { leverages: [100] },
    totals: {
      balance: 999515,
      equity: 998810,
      used: 36368,
      free: 962442,
      floating: -705,
      realized: -425,
    },
    quote: { at: t, bid: 363669, ask: 363678 },
  } as unknown as Snapshot;
  const { account, positions, history, pendingOrders } = adaptDemo(data);
  expect(account?.equity).toBe(9988.1);
  expect(positions[0]).toMatchObject({
    profit: -0.9,
    commission: -0.6,
    swap: -6.15,
    volume: 0.1,
    sl: 3630,
  });
  expect(
    history[0].profit + history[0].swap + history[0].commission,
  ).toBeCloseTo(-4.25);
  expect(pendingOrders[0].price).toBe(3635);
});

test("CFD ticket estimates use contract size, settlement FX and cent rounding", () => {
  const stock = {
    symbol: "AAPL",
    contract: 1,
    digits: 2,
    fx: 100000000,
    percentage: true,
    long: -6000000,
  } as Spec;
  expect(contractCents(stock, 35154, 10, 3.33)).toBe(1056);
  expect(overnight(stock, true, 1000, 35144)).toBe(-59);
  const yen = {
    symbol: "USDJPY",
    contract: 100000,
    digits: 3,
    fx: 617429,
  } as Spec;
  expect(contractCents(yen, 100, 100)).toBe(6174);
  expect(contractCents(yen, -100, 100)).toBe(-6174);
  const gold = {
    symbol: "XAUUSD",
    contract: 100,
    digits: 2,
    fx: 100000000,
    long: -61510000,
  } as Spec;
  expect(overnight(gold, true, 1, 363669)).toBe(-62);
});

test("multi-instrument marks are independent of the selected ticket", () => {
  const base = {
    size: 10,
    side: "buy",
    sl: null,
    tp: null,
    opened: 1,
    fee: 6,
    swap: 0,
  };
  const data = {
    account: {
      settings: { USDJPY: 20 },
      positions: [
        { ...base, id: 1, symbol: "USDJPY", digits: 3, entry: 161000 },
        { ...base, id: 2, symbol: "AAPL", digits: 2, entry: 34500 },
      ],
      history: [],
      pending: [],
    },
    spec: { symbol: "BTCUSD", digits: 1 },
    quote: { symbol: "BTCUSD", bid: 502140, ask: 502240 },
    marks: { 1: { gross: 617, exit: 161100 }, 2: { gross: -10, exit: 34400 } },
  } as unknown as Snapshot;
  const { positions } = adaptDemo(data);
  expect(positions.map((p) => [p.symbol, p.currentPrice, p.profit])).toEqual([
    ["USDJPY", 161.1, 6.17],
    ["AAPL", 344, -0.1],
  ]);
  expect(leverage(data.account, { symbol: "USDJPY" } as Spec)).toEqual(20);
});

test("USD value and margin cost sizing step safely with commission headroom", () => {
  const gold = {
    symbol: "XAUUSD",
    contract: 100,
    digits: 2,
    fx: 100000000,
    min: 1,
    max: 1000,
    step: 1,
    fee: 6000000,
    minimumFee: 0,
  } as Spec;
  // 1 lot = $363,678 notional, $727.36 margin @ 1:500
  expect(lotSizeFromUsd(gold, 363678, 500, 10000, "cost", 1000)).toBe(13);
  expect(lotSizeFromUsd(gold, 363678, 500, 728, "cost", 1000)).toBe(0);
  expect(lotSizeFromUsd(gold, 363678, 500, 4000000, "value", 1000)).toBe(10);
  expect(formatCountdown(6_542_000)).toBe("01:49:02");
  expect(formatCountdown(90_061_000)).toBe("1d 01:01:01");
  // 1 lot XAUUSD: 1 tick ($0.01) = $1.00 = 100 cents. Equity $1000, used $727.36 -> stopOut $363.68.
  // Buffer = $636.32 = 636.32 ticks => buy liq = 363669 - 636 = 363033.
  expect(estimateDemoLiqPrice(gold, true, 363678, 363669, 100, 100000, 72736)).toBe(363033);
  expect(estimateDemoLiqPrice(gold, false, 363669, 363678, 100, 100000, 72736)).toBe(364314);
});

test("demoMaxLot and demoLotPresets scale appropriately per symbol class and step", () => {
  expect(demoMaxLot({ symbol: "XAUUSD", contract: 100, min: 1, max: 1000, step: 1 })).toBe(10_000);
  expect(demoMaxLot({ symbol: "XAUUSD", contract: 100, min: 1, max: 25_000, step: 1 })).toBe(25_000);
  expect(demoMaxLot({ symbol: "XAGUSD", contract: 5_000, min: 1, max: 1000, step: 1 })).toBe(10_000);
  expect(demoMaxLot({ symbol: "BTCUSD", contract: 1, min: 1, max: 500, step: 1 })).toBe(10_000);
  expect(demoMaxLot({ symbol: "EURUSD", contract: 100_000, min: 1, max: 1000, step: 1 })).toBe(20_000);
  expect(demoMaxLot({ symbol: "USOIL", contract: 1_000, min: 1, max: 1000, step: 1 })).toBe(50_000);
  expect(demoMaxLot({ symbol: "ETHUSD", contract: 1, min: 1, max: 1000, step: 1 })).toBe(50_000);
  expect(demoMaxLot({ symbol: "NAS100", contract: 1, min: 1, max: 5000, step: 1 })).toBe(100_000);
  expect(demoMaxLot({ symbol: "XAUUSD", contract: 100, min: 10, max: 1000, step: 25 })).toBe(9_985);

  expect(demoLotPresets({ min: 1, step: 1 }, 10_000)).toEqual([10, 50, 100, 500]);
  expect(demoLotPresets({ min: 1, step: 1 }, 20_000)).toEqual([10, 100, 500, 1_000]);
  expect(demoLotPresets({ min: 1, step: 1 }, 100_000)).toEqual([100, 500, 1_000, 5_000]);
  expect(demoLotPresets({ min: 10, step: 25 }, 9_985)).toEqual([10, 35, 85, 485]);
});

test("Gate net BE uses the remaining ticket fee and signed swap, once per position", () => {
  const spec = { symbol: "XAUUSD", digits: 2, contract: 100, fx: 100000000 } as Spec;
  for (const side of ["buy", "sell"] as const) {
    const dir = side === "buy" ? 1 : -1;
    const pos = { entry: 356351, side, size: 2000, fee: 12000, swap: 0, sl: null };
    const target = demoBreakEvenTicks(spec, pos)!;
    expect(target).toBe(pos.entry + dir * 6);
    expect(canSetDemoBreakEven(pos, target, target + dir * 49, 50)).toBe(false);
    expect(canSetDemoBreakEven(pos, target, target + dir * 50, 50)).toBe(true);
    expect(canSetDemoBreakEven({ ...pos, sl: target + dir }, target, target + dir * 51, 50)).toBe(false);
    for (const swap of [-12345, -4000, 0, 16000, 16001]) {
      const sl = demoBreakEvenTicks(spec, { ...pos, swap })!;
      const net = (ticks: number) => contractCents(spec, (ticks - pos.entry) * dir, pos.size) + swap - pos.fee;
      expect(net(sl)).toBeGreaterThanOrEqual(0);
      expect(net(sl - dir)).toBeLessThan(0);
    }
  }
});

test("Gate BE supports sub-cent tick values, conversion and invalid contract data", () => {
  const stock = { symbol: "AAPL", digits: 2, contract: 1, fx: 100000000 } as Spec;
  const pos = { entry: 17100, side: "buy" as const, size: 10, fee: 20, swap: -3 };
  expect(demoBreakEvenTicks(stock, pos)).toBe(17330);
  expect(demoBreakEvenTicks({ ...stock, fx: 50000000 }, pos)).toBe(17560);
  expect(demoBreakEvenTicks({ ...stock, fx: 0 }, pos)).toBeNull();
  expect(demoBreakEvenTicks(stock, { ...pos, size: 0 })).toBeNull();
});

test("Gate demo market helpers map CFD and Perpetual Futures symbols cleanly", () => {
  expect(gateDemoFeedSource("cfd")).toBe("gate-tradfi");
  expect(gateDemoFeedSource("futures")).toBe("gate-futures");
  expect(mapDemoSymbolBetweenMarkets("XAUUSD", "futures")).toBe("XAU_USDT");
  expect(mapDemoSymbolBetweenMarkets("US500", "futures")).toBe("SPX500_USDT");
  expect(mapDemoSymbolBetweenMarkets("XTIUSD", "futures")).toBe("CL_USDT");
  expect(mapDemoSymbolBetweenMarkets("XAU_USDT", "cfd")).toBe("XAUUSD");
  expect(mapDemoSymbolBetweenMarkets("SPX500_USDT", "cfd")).toBe("US500");
  expect(mapDemoSymbolBetweenMarkets("UNKNOWN", "futures")).toBe("XAU_USDT");
  expect(formatDemoSymbol("XAU_USDT")).toBe("XAUUSDT");
  expect(formatDemoSymbol("BTC_USDT")).toBe("BTCUSDT");
  expect(formatDemoSymbol("XAUUSD")).toBe("XAUUSD");
});

test("Perpetual Futures demo charges percentage taker fee and adapts productType", () => {
  const perpSpec = {
    symbol: "XAU_USDT",
    digits: 2,
    contract: 1,
    fx: 100000000,
    currency: "USDT",
    fee: 750, // 0.075%
    feePct: true,
    minimumFee: 0,
    leverages: [1, 10, 50],
    leverage: 10,
    market: "futures",
  } as Spec;
  // 1.00 oz at 3580.10 -> notional $3580.10 * 0.075% = $2.69 (269 cents)
  expect(feeCents(perpSpec, 100, 358010)).toBe(269);
  const adapted = adaptDemo({
    market: "futures",
    now: 1798816200000,
    live: true,
    spec: perpSpec,
    quote: {
      symbol: "XAU_USDT",
      bid: 358000,
      ask: 358010,
      at: 1798816200000,
      open: true,
      mode: "4",
    },
    totals: { balance: 1000000, equity: 1000000, used: 0, free: 1000000, realized: 0, floating: 0 },
    account: {
      revision: 1,
      initial: 1000000,
      leverage: 10,
      next: 2,
      positions: [],
      history: [],
      pending: [{ id: 1, symbol: "XAU_USDT", side: "buy", size: 100, limit: 357000, sl: null, tp: null, placed: 1798816200000, digits: 2 }],
    },
  });
  expect(adapted.account?.broker).toBe("Gate Futures");
  expect(adapted.account?.currency).toBe("USDT");
  expect(adapted.orders[0]?.productType).toBe("PERP");
  expect(adapted.orders[0]?.base).toBe("unit");
});
