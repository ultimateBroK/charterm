import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  saveTradeMemory,
  getTradeMemories,
  getSymbolMemoryBrief,
  detectSymbolFromText,
  seedInitialTradeMemoriesIfNeeded,
} from "./trade-memory";
import { getPatternAnalytics, getPatternStatsBrief } from "./pattern-engine";
import { getAssetProfile, getAssetProfileBrief } from "./asset-profiles";

describe("Tầng 1: Trade Memory & Auto-Evaluator", () => {
  it("seeds initial trade memories and retrieves them", () => {
    seedInitialTradeMemoriesIfNeeded();
    const memories = getTradeMemories({ limit: 10 });
    assert.ok(memories.length > 0);
    assert.ok(memories.some((m) => m.symbol === "XAUUSD"));
  });

  it("saves a new trade memory record with PENDING status", () => {
    const record = saveTradeMemory({
      symbol: "XAUUSD",
      timeframe: "m15",
      direction: "BUY",
      entryPrice: 2340.0,
      stopLoss: 2335.0,
      takeProfit: 2355.0,
      session: "NY_AM",
      pattern: "NY_AM_JUDAS_SWEEP",
      setupReason: "Test setup after Asian sweep",
    });

    assert.ok(record.id);
    assert.equal(record.symbol, "XAUUSD");
    assert.equal(record.direction, "BUY");
    assert.equal(record.status, "PENDING");

    const fetched = getTradeMemories({ symbol: "XAUUSD" });
    assert.ok(fetched.some((m) => m.id === record.id));
  });

  it("generates a formatted symbol memory brief with lessons", () => {
    const brief = getSymbolMemoryBrief("XAUUSD");
    assert.ok(brief.includes("KÝ ỨC THỰC CHIẾN"));
    assert.ok(brief.includes("XAUUSD"));
  });

  it("detects forex and commodity symbols from freeform user text", () => {
    assert.equal(detectSymbolFromText("Phân tích giá vàng hôm nay"), "XAUUSD");
    assert.equal(detectSymbolFromText("Cho tôi nhận định về BTC"), "BTCUSD");
    assert.equal(detectSymbolFromText("Cặp EURUSD xu hướng thế nào"), "EURUSD");
    assert.equal(detectSymbolFromText("Thời tiết Hà Nội hôm nay"), null);
  });
});

describe("Tầng 2: Quantitative Pattern Engine", () => {
  it("calculates pattern analytics for multi-session SMC patterns", () => {
    const patterns = getPatternAnalytics("XAUUSD");
    assert.ok(patterns.length >= 4);

    const nyJudas = patterns.find((p) => p.patternId === "NY_AM_JUDAS_SWEEP");
    assert.ok(nyJudas);
    assert.equal(nyJudas.session, "NY_AM");
    assert.ok(nyJudas.winRate > 60);
    assert.ok(nyJudas.avgRr > 1.5);
    assert.ok(nyJudas.expectancy > 0);

    const silverBullet = patterns.find((p) => p.patternId === "NY_SILVER_BULLET");
    assert.ok(silverBullet);
    assert.equal(silverBullet.session, "NY_AM");

    const asianSweep = patterns.find((p) => p.patternId === "ASIAN_SWEEP_LONDON_EXPANSION");
    assert.ok(asianSweep);
    assert.equal(asianSweep.session, "LONDON");
  });

  it("generates pattern stats brief for AI context injection", () => {
    const brief = getPatternStatsBrief("XAUUSD");
    assert.ok(brief.includes("THƯ VIỆN XÁC SUẤT MẪU HÌNH ĐỊNH LƯỢNG"));
    assert.ok(brief.includes("NY_AM"));
    assert.ok(brief.includes("Win Rate"));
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
