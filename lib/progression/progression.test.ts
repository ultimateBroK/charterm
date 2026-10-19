import { describe, it, expect } from "../test-compat";
import {
  RANKS,
  rankForXp,
  nextRank,
  xpForNextRank,
} from "./ranks";
import { XP_EVENT_XP, DAILY_XP_CAP, xpForDay } from "./xp";
import { computeStreaks, type StreakDay } from "./streaks";
import { dailyQuests, QUEST_POOL } from "./quests";
import {
  deriveProgression,
  type ProgressionDayInput,
} from "./derive";

describe("ranks", () => {
  it("has 8 ranks with monotonic thresholds", () => {
    expect(RANKS.length).toBe(8);
    for (let i = 1; i < RANKS.length; i++) {
      expect(RANKS[i].minXp).toBeGreaterThan(RANKS[i - 1].minXp);
    }
  });

  it("rank never demotes — floor of the XP band", () => {
    expect(rankForXp(0).id).toBe("L1");
    expect(rankForXp(299).id).toBe("L1");
    expect(rankForXp(300).id).toBe("L2");
    expect(rankForXp(900).id).toBe("L3");
    expect(rankForXp(1999).id).toBe("L3");
    expect(rankForXp(2000).id).toBe("L4");
    expect(rankForXp(15000).id).toBe("L8");
    expect(rankForXp(999999).id).toBe("L8");
  });

  it("L3 Kỷ Luật at 900 XP per plan", () => {
    const l3 = rankForXp(900);
    expect(l3.nameVi).toBe("Kỷ Luật");
    expect(l3.id).toBe("L3");
  });

  it("nextRank returns null at L8, distance otherwise", () => {
    expect(nextRank(15000)).toBeNull();
    expect(nextRank(0)?.id).toBe("L2");
    expect(xpForNextRank(1187)).toBe(2000 - 1187);
  });
});

describe("xp", () => {
  it("7 discipline events with plan XP values", () => {
    expect(XP_EVENT_XP.check_in_killzone).toBe(10);
    expect(XP_EVENT_XP.journal_before_entry).toBe(20);
    expect(XP_EVENT_XP.a_grade_executed).toBe(50);
    expect(XP_EVENT_XP.no_fomo).toBe(25);
    expect(XP_EVENT_XP.risk_compliant).toBe(30);
    expect(XP_EVENT_XP.review_closed).toBe(20);
    expect(XP_EVENT_XP.patient_day).toBe(30);
    expect(DAILY_XP_CAP).toBe(150);
  });

  it("caps a full discipline day at 150 before multiplier", () => {
    const day = {
      checkInKillzone: true,
      journalBeforeEntry: true,
      aGradeExecuted: true,
      noFomo: true,
      riskCompliant: true,
      reviewClosed: true,
      patientDay: false,
    };
    // 10+20+50+25+30+20 = 155 -> cap 150
    const xp = xpForDay(day, 1);
    expect(xp.base).toBe(150);
  });

  it("patient day replaces trading-day events, not stacks them", () => {
    // A patient day has no trades: no a_grade, no journal entry, but
    // check_in/no_fomo/risk/review can still apply.
    const day = {
      checkInKillzone: true,
      journalBeforeEntry: false,
      aGradeExecuted: false,
      noFomo: true,
      riskCompliant: true,
      reviewClosed: true,
      patientDay: true,
    };
    // 10+25+30+20+30 = 115 — under cap, no clash
    expect(xpForDay(day, 1).base).toBe(115);
  });

  it("streak multiplier is 1 + 0.02*min(streak,25), max 1.5", () => {
    expect(xpForDay({ patientDay: true } as never, 0).multiplier).toBe(1);
    expect(xpForDay({ patientDay: true } as never, 4).multiplier).toBe(1.08);
    expect(xpForDay({ patientDay: true } as never, 25).multiplier).toBe(1.5);
    expect(xpForDay({ patientDay: true } as never, 60).multiplier).toBe(1.5);
  });

  it("XP total applies multiplier to the capped base", () => {
    const day = {
      checkInKillzone: true,
      journalBeforeEntry: true,
      aGradeExecuted: true,
      noFomo: true,
      riskCompliant: true,
      reviewClosed: true,
      patientDay: false,
    };
    const res = xpForDay(day, 10); // multiplier 1.2
    expect(res.base).toBe(150);
    expect(res.total).toBe(180);
  });
});

describe("streaks", () => {
  it("counts consecutive on-plan days, resets on off-plan, no panic red", () => {
    const days: StreakDay[] = [
      { date: "2026-10-10", onPlan: true },
      { date: "2026-10-11", onPlan: true },
      { date: "2026-10-12", onPlan: false },
      { date: "2026-10-13", onPlan: true },
      { date: "2026-10-14", onPlan: true },
    ];
    const s = computeStreaks(days);
    expect(s.current).toBe(2);
    expect(s.longest).toBe(2);
    // broken days render gray, never "breached" alarm
    expect(s.brokenDates).toEqual(["2026-10-12"]);
  });

  it("empty input yields zero streak", () => {
    const s = computeStreaks([]);
    expect(s.current).toBe(0);
    expect(s.longest).toBe(0);
  });

  it("trailing off-plan day does not panic the current streak display", () => {
    const s = computeStreaks([
      { date: "2026-10-17", onPlan: true },
      { date: "2026-10-18", onPlan: false },
    ]);
    expect(s.current).toBe(0);
    expect(s.longest).toBe(1);
  });
});

describe("derive — fixture vàng 1 187 XP / 10 ngày", () => {
  // Fixture: 10 ngày live liên tục, streak 0..9 (multiplier 1.00 → 1.18).
  // Tuần 1 yếu (2 ngày weak 55: quên check-in + không journal),
  // sau đó tăng dần: traded_journal 105, no_trade 115, full 150 ×2,
  // rồi traded_journal 105 và 3 ngày patient 115.
  // Events engine: check10 journal20 agrade50 nofomo25 risk30 review20 patient30.
  const mkDay = (
    date: string,
    variant:
      | "full" // 150 (cap): có lệnh A+ đúng chuẩn + journal trước lệnh
      | "traded_journal" // 105: có lệnh (không A+) + journal trước lệnh
      | "no_trade" // 115: không lệnh, review đủ — patient_day
      | "weak", // 55: quên check-in killzone, không journal
  ): ProgressionDayInput => {
    const base = {
      date,
      source: "live" as const,
      killzoneCheckIn: true,
      riskCompliant: true,
      reviewClosed: true,
      noOutOfKillzoneTrades: true,
      journalNotes: 1,
      journalBeforeEntry: false,
      aGradeTrades: 0,
      trades: 0,
    };
    if (variant === "full")
      return { ...base, journalBeforeEntry: true, aGradeTrades: 1, trades: 1 };
    if (variant === "traded_journal")
      return { ...base, journalBeforeEntry: true, trades: 1 };
    if (variant === "no_trade") return base;
    // weak: quên check-in killzone + không journal
    return {
      ...base,
      killzoneCheckIn: false,
      journalBeforeEntry: false,
      journalNotes: 0,
    };
  };

  const days: ProgressionDayInput[] = [
    mkDay("2026-10-09", "weak"), // 55 × 1.00 = 55.0, streak sau: 1
    mkDay("2026-10-10", "weak"), // 55 × 1.02 = 56.1, streak: 2
    mkDay("2026-10-11", "traded_journal"), // 105 × 1.04 = 109.2, streak: 3
    mkDay("2026-10-12", "no_trade"), // 115 × 1.06 = 121.9, streak: 4
    mkDay("2026-10-13", "full"), // 150 × 1.08 = 162.0, streak: 5
    mkDay("2026-10-14", "full"), // 150 × 1.10 = 165.0, streak: 6
    mkDay("2026-10-15", "traded_journal"), // 105 × 1.12 = 117.6, streak: 7
    mkDay("2026-10-16", "no_trade"), // 115 × 1.14 = 131.1, streak: 8
    mkDay("2026-10-17", "no_trade"), // 115 × 1.16 = 133.4, streak: 9
    mkDay("2026-10-18", "no_trade"), // 115 × 1.18 = 135.7, streak: 10
  ];

  it("totals exactly 1187 XP", () => {
    const p = deriveProgression(days);
    expect(p.totalXp).toBe(1187);
  });

  it("ranks L3 Kỷ Luật at 1187 XP with correct progress", () => {
    const p = deriveProgression(days);
    expect(p.rank.id).toBe("L3");
    expect(p.rank.nameVi).toBe("Kỷ Luật");
    expect(p.currentStreak).toBe(10);
    expect(p.xpToNextRank).toBe(2000 - 1187);
  });

  it("demo days contribute zero XP but keep the day listed", () => {
    const p = deriveProgression([
      { ...mkDay("2026-10-19", "full"), source: "demo" },
    ]);
    expect(p.totalXp).toBe(0);
    expect(p.rank.id).toBe("L1");
    expect(p.days.length).toBe(1);
    expect(p.days[0].xp).toBe(0);
  });

  it("XP math never touches profit/win/loss fields", () => {
    const day: ProgressionDayInput = {
      ...mkDay("2026-10-19", "full"),
      // P&L fields exist in inputs but must not change XP
      dayPnl: -500,
      winCount: 0,
      lossCount: 3,
 } as ProgressionDayInput;
    const clean = mkDay("2026-10-19", "full");
    const withPnl = deriveProgression([day]);
    const without = deriveProgression([clean]);
    expect(withPnl.totalXp).toBe(without.totalXp);
  });
});
