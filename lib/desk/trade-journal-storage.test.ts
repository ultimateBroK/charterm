import { describe, it, expect, beforeEach } from "bun:test";
import {
  getJournalEntries,
  saveJournalEntry,
  deleteJournalEntry,
  COMMON_SMC_TAGS,
  COMMON_EMOTIONS,
} from "./trade-journal-storage";

describe("Trade Journal Storage", () => {
  const mockStorage: Record<string, string> = {};

  beforeEach(() => {
    for (const key of Object.keys(mockStorage)) {
      delete mockStorage[key];
    }
    // Mock window and localStorage for bun runtime
    (globalThis as any).window = {
      localStorage: {
        getItem: (k: string) => mockStorage[k] ?? null,
        setItem: (k: string, v: string) => {
          mockStorage[k] = v;
        },
        removeItem: (k: string) => {
          delete mockStorage[k];
        },
      },
      dispatchEvent: () => true,
    };
  });

  it("saves and retrieves a journal reflection entry", () => {
    const entry = saveJournalEntry(99991, {
      tags: ["FVG (Fair Value Gap)", "London Killzone"],
      grade: "A+",
      emotion: "Disciplined",
      notes: "Perfect entry at 50% FVG during London open.",
    });

    expect(entry.ticket).toBe(99991);
    expect(entry.grade).toBe("A+");
    expect(entry.emotion).toBe("Disciplined");
    expect(entry.tags).toContain("FVG (Fair Value Gap)");

    const all = getJournalEntries();
    expect(all[99991]).toBeDefined();
    expect(all[99991]?.notes).toBe("Perfect entry at 50% FVG during London open.");
  });

  it("updates an existing entry without losing previous tags", () => {
    saveJournalEntry(99992, {
      tags: ["Order Block (OB)"],
      grade: "B",
    });

    saveJournalEntry(99992, {
      notes: "Adjusted stop loss to breakeven.",
    });

    const all = getJournalEntries();
    expect(all[99992]?.tags).toEqual(["Order Block (OB)"]);
    expect(all[99992]?.grade).toBe("B");
    expect(all[99992]?.notes).toBe("Adjusted stop loss to breakeven.");
  });

  it("deletes a journal reflection entry", () => {
    saveJournalEntry(99993, {
      tags: ["Silver Bullet"],
      grade: "A",
    });
    expect(getJournalEntries()[99993]).toBeDefined();

    deleteJournalEntry(99993);
    expect(getJournalEntries()[99993]).toBeUndefined();
  });

  it("provides predefined SMC tags and common emotions", () => {
    expect(COMMON_SMC_TAGS.length).toBeGreaterThanOrEqual(10);
    expect(COMMON_EMOTIONS.length).toBeGreaterThanOrEqual(5);
  });
});
