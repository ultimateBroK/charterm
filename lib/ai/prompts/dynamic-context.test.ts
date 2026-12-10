import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildDynamicContext, formatSessionNowLine } from "./dynamic-context";
import { formatLivePriceSnapshot } from "./live-price-snapshot";
import type { DeskSessionResponse } from "@/lib/desk/types";

// Summer date → MT5 DST active (UTC+2 / Helsinki)
const SUMMER = new Date("2026-08-17T10:00:00.000Z");
// Winter date → MT5 non-DST (UTC+3 / Moscow)
const WINTER = new Date("2026-01-15T10:00:00.000Z");

describe("buildDynamicContext", () => {
  it("includes UTC/UTC+7 timestamps and the market day", () => {
    const out = buildDynamicContext(SUMMER);
    assert.match(out, /17\/08\/2026 \d{2}:\d{2} UTC/);
    assert.match(out, /UTC\+7/);
    assert.match(out, /\[Thứ/);
  });

  it("detects MT5 summer DST → UTC+2 (Helsinki)", () => {
    const out = buildDynamicContext(SUMMER);
    assert.match(out, /Giờ MT5 server hiện tại: .* UTC\+2 \(Mùa hè \/ DST\)/);
    assert.match(out, /Để đổi MT5 → UTC: trừ 2h/);
    assert.match(out, /Để đổi MT5 → UTC\+7: cộng 5h/);
  });

  it("detects MT5 winter non-DST → UTC+3 (Moscow)", () => {
    const out = buildDynamicContext(WINTER);
    assert.match(out, /UTC\+3 \(Mùa đông \/ non-DST\)/);
    assert.match(out, /trừ 3h/);
    assert.match(out, /cộng 4h/);
  });

  it("appends optional activeDeskLine / killzone / news / price-snapshot / client-system lines", () => {
    const out = buildDynamicContext(SUMMER, {
      activeDeskLine: "Symbol đang chọn trên Desk: EURUSD | Khung: M15",
      killzonesLine: "🕐 Killzone đang hoạt động: London KZ",
      newsLine: "⚠️ Tin sắp ra: Nonfarm Payrolls 19:30 UTC+7",
      priceSnapshot: "[REAL-TIME PRICE ACTION SNAPSHOT - XAUUSD]",
      clientSystem: "Bạn là trợ lý riêng.",
    });
    assert.ok(out.includes("Symbol đang chọn trên Desk: EURUSD"));
    assert.ok(out.includes("London KZ"));
    assert.ok(out.includes("Nonfarm Payrolls"));
    assert.ok(out.includes("REAL-TIME PRICE ACTION SNAPSHOT"));
    assert.ok(out.includes("Bạn là trợ lý riêng."));
    // clientSystem is appended last
    assert.ok(out.indexOf("Bạn là trợ lý riêng.") > out.indexOf("Nonfarm Payrolls"));
  });

  it("omits empty optional lines gracefully", () => {
    const out = buildDynamicContext(SUMMER, { priceSnapshot: "", newsLine: "" });
    assert.ok(!out.includes("undefined"));
    assert.ok(!out.includes("null"));
  });
});

describe("formatSessionNowLine", () => {
  const base: DeskSessionResponse = {
    nowUtc: SUMMER.toISOString(),
    minuteOfDay: 600,
    isClosed: false,
    closedReason: null,
    sessions: [],
    killzones: [],
    silverBullets: [],
    fetchedAt: SUMMER.toISOString(),
  };

  it("renders active sessions, killzones and Silver Bullet", () => {
    const out = formatSessionNowLine({
      ...base,
      sessions: [{ id: "london", label: "London", kind: "session", startMin: 0, endMin: 60 }],
      killzones: [{ id: "london_kz", label: "London KZ", kind: "killzone", startMin: 0, endMin: 60 }],
      silverBullets: [
        { id: "london_sb", label: "London SB", active: true },
        { id: "ny_sb", label: "NY SB", active: false },
      ],
    });
    assert.ok(out?.includes("London"));
    assert.ok(out?.includes("London KZ"));
    assert.ok(out?.includes("Silver Bullet ACTIVE"));
  });

  it("returns null when nothing is active", () => {
    assert.equal(formatSessionNowLine(base), null);
  });

  it("flags a closed market instead of sessions", () => {
    const out = formatSessionNowLine({ ...base, isClosed: true, closedReason: "Cuối tuần" });
    assert.ok(out?.includes("đóng cửa"));
    assert.ok(out?.includes("Cuối tuần"));
  });
});

describe("formatLivePriceSnapshot", () => {
  it("renders a grounded snapshot with the AI instruction", () => {
    const out = formatLivePriceSnapshot({
      symbol: "XAUUSD",
      lastClose: 4100.5,
      open: 4098,
      high: 4102,
      low: 4095,
      highestHigh: 4110,
      lowestLow: 4085,
      decimals: 2,
      shortTermVi: "Xu hướng ngắn hạn M15 nghiêng về TĂNG",
      priceActionVi: "Pinbar tăng gần đây",
    });
    assert.match(out, /XAUUSD/);
    assert.match(out, /4100\.50/);
    assert.match(out, /HƯỚNG DẪN AI/);
    assert.match(out, /KHÔNG được tư vấn chờ giá về điểm cũ/);
  });
});
