import { expect, test } from "bun:test";
import { autoDetectPropFirm, calculateRisk, RISK_GUARD_PRESETS, PROP_FIRM_MODELS, selectRiskModel, selectRiskPhase } from "../src";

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

test("automatic and UI preset paths preserve The5ers Bootcamp Phase 3", () => {
  const bootcamp = { ...account, broker: "The5ers", name: "Bootcamp Phase 3" };
  const detected = autoDetectPropFirm(bootcamp);
  expect(detected.phase).toBe("phase3");
  for (const rules of [undefined, RISK_GUARD_PRESETS[detected.presetId]]) {
    const result = calculateRisk({ account: bootcamp, now, rules });
    expect(result.config.phase).toBe("phase3");
    expect(result.config.modelId).toBe("the5ers_bootcamp");
    expect(result.profitTarget.targetPercent).toBe(6);
    expect(result.config.maxDailyLossPercent).toBe(0);
  }
});

test("model changes respect evaluation steps and Bootcamp phase limits", () => {
  const config = RISK_GUARD_PRESETS.the5ers_p3;
  for (const model of Object.values(PROP_FIRM_MODELS)) {
    const next = selectRiskModel(config, model);
    expect(next.phase).toBe(["funded", "phase1", "phase2", "phase3"][model.totalSteps]);
    expect(next.firm).toBe(model.firmId);
  }
  const funded = selectRiskPhase(config, "funded");
  expect([funded.maxDailyLossPercent, funded.maxTotalLossPercent, funded.profitTargetPercent]).toEqual([3, 4, 0]);
  const back = selectRiskPhase({ ...funded, maxTotalLossPercent: 2 }, "phase3");
  expect([back.maxDailyLossPercent, back.maxTotalLossPercent, back.profitTargetPercent]).toEqual([0, 2, 6]);
  expect(calculateRisk({ account, rules: { ...back, customProfitTargetPercent: 7 } }).profitTarget.targetPercent).toBeCloseTo(7, 10);
  expect(calculateRisk({ account, rules: { ...back, customProfitTargetAmount: 800 } }).profitTarget.targetPercent).toBeCloseTo(8, 10);
});

test("changing phase without a model keeps the account's own firm and limits", () => {
  const custom = { ...RISK_GUARD_PRESETS.custom, customProfitTargetAmount: 200, maxDailyLossPercent: 2 };
  expect(selectRiskPhase(custom, "phase2")).toEqual({ ...custom, phase: "phase2" });
  const legacy = { ...RISK_GUARD_PRESETS.ftmo_p1, modelId: undefined };
  expect(selectRiskPhase(legacy, "phase2").firm).toBe("ftmo");
});
