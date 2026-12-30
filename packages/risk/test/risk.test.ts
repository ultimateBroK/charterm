import { expect, test } from "bun:test";
import { calculateRisk } from "../src";

test("a broker-neutral snapshot supports deterministic daily and total limits", () => {
  const result = calculateRisk({
    account: { balance: 9950, equity: 9900 },
    rules: { firm: "custom", preset: "custom", initialBalance: 10000, maxTotalLossPercent: 10, maxDailyLossPercent: 5 },
    now: new Date("2026-03-08T22:00:00Z"),
    history: [{ closeTime: "2026-03-08T21:55:00Z", profit: -45, commission: -5 }],
  });
  expect(result.daily.closedPnlToday).toBe(-50);
  expect(result.daily.startingCapital).toBe(10000);
  expect(result.maxDrawdown.breachThresholdLevel).toBe(9000);
  expect(result.maxDrawdown.bufferRemaining).toBe(900);
  expect(result).not.toHaveProperty("brandTheme");
});

const account = { balance: 10000, equity: 10000 };
const now = new Date("2026-12-24T12:00:00Z");
const history = [
  { closeTime: "2026-12-22T08:00:00Z", profit: 600 },
  { closeTime: "2026-12-22T10:00:00Z", profit: -600 },
];

test("partial rules never borrow another firm's model", () => {
  for (const firm of ["propr", "ftmo", "the5ers", "e8", "goat"] as const) {
    const r = calculateRisk({ account, now, rules: { firm } });
    expect(r.selectedModel?.firmId).toBe(firm);
    expect(r.config.preset.startsWith(firm + "_")).toBe(true);
  }
  expect(calculateRisk({ account, rules: { preset: "ftmo_p1" } }).config.firm).toBe("ftmo");
});

test("trailing follows close timestamps, EOD ignores intraday peaks", () => {
  const rules = { firm: "custom", initialBalance: 10000, maxTotalLossPercent: 10 } as const;
  for (const drawdownType of ["trailing_equity", "trailing_closed_balance", "trailing_eod"] as const) {
    for (const rows of [history, [...history].reverse()]) {
      const first = rows[0];
      const r = calculateRisk({ account, history: rows, now, rules: { ...rules, drawdownType } });
      expect(r.maxDrawdown.breachThresholdLevel).toBe(drawdownType === "trailing_eod" ? 9000 : 9600);
      expect(rows[0]).toBe(first);
    }
  }
  const overnight = [history[0]!, { ...history[1]!, closeTime: "2026-12-23T10:00:00Z" }];
  expect(calculateRisk({ account, history: overnight, now, rules: { ...rules, drawdownType: "trailing_eod" } })
    .maxDrawdown.breachThresholdLevel).toBe(9600);
});

test("net PnL accepts cost aliases once", () => {
  const trade = { closeTime: now.toISOString(), profit: 100, commission: 0, swap: 0, fee: -2, storage: -1 };
  expect(calculateRisk({ account, now, history: [trade], rules: {firm: "propr"} }).daily.closedPnlToday).toBe(97);
});
