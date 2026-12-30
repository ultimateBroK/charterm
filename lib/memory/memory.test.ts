import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getPatternAnalytics, getPatternStatsBrief } from "./pattern-engine";
import { getAssetProfile, getAssetProfileBrief } from "./asset-profiles";

describe("Pattern Analytics Guardrail", () => {
  it("does not emit unverified hardcoded pattern statistics", () => {
    assert.deepEqual(getPatternAnalytics("XAUUSD"), []);
    assert.deepEqual(getPatternAnalytics("EURUSD", "NY_AM"), []);
    assert.equal(getPatternStatsBrief("XAUUSD"), "");
  });
});

describe("Tầng 3: Asset Regime Profiles", () => {
  it("looks up asset profiles for major instruments", () => {
    const gold = getAssetProfile("XAUUSD");
    assert.ok(gold);
    assert.equal(gold.category, "metals");
    assert.ok(gold.minSlBufferPips >= 30);
    assert.ok(gold.bestKillzones.some((k) => k.name.includes("New York")));
    assert.ok(gold.knownTraps.length > 0);

    const btc = getAssetProfile("BTCUSD");
    assert.ok(btc);
    assert.equal(btc.category, "crypto");

    const eurusd = getAssetProfile("EURUSD");
    assert.ok(eurusd);
    assert.equal(eurusd.category, "forex_majors");
  });

  it("generates asset profile brief with killzones and known traps", () => {
    const brief = getAssetProfileBrief("XAUUSD");
    assert.ok(brief.includes("HỒ SƠ ĐẶC TÍNH CẶP TIỀN"));
    assert.ok(brief.includes("XAUUSD"));
    assert.ok(brief.includes("Khung giờ vàng"));
    assert.ok(brief.includes("Cạm bẫy cần cảnh giác"));
  });
});
