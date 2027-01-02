import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import {
  getJournalEntries,
  saveJournalEntry,
  saveJournalEntryWithStatus,
  deleteJournalEntry,
  hydrateJournalEntriesFromServer,
  COMMON_SMC_TAGS,
  COMMON_EMOTIONS,
} from "./trade-journal-storage";

describe("Trade Journal Storage", () => {
  const realFetch = globalThis.fetch;
  const mockStorage: Record<string, string> = {};

  beforeEach(() => {
    for (const key of Object.keys(mockStorage)) {
      delete mockStorage[key];
    }
    const localStorage = {
      getItem: (k: string) => mockStorage[k] ?? null,
      setItem: (k: string, v: string) => {
        mockStorage[k] = v;
      },
      removeItem: (k: string) => {
        delete mockStorage[k];
      },
    };
    (globalThis as Record<string, unknown>).window = {
      localStorage,
      dispatchEvent: () => true,
    };
    (globalThis as Record<string, unknown>).localStorage = localStorage;
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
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

  it("returns real server error when PUT /api/storage fails", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: "SQLite busy" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })) as unknown as typeof fetch;

    const { entry, sync } = await saveJournalEntryWithStatus(101, {
      notes: "Test note",
      grade: "A",
    });
    expect(entry.notes).toBe("Test note");
    expect(sync.ok).toBe(false);
    expect(sync.error).toBe("SQLite busy");
    expect(getJournalEntries()[101]?.notes).toBe("Test note");
  });

  it("hydrates newer remote entries from /api/storage", async () => {
    mockStorage["charterm:trade-journal-notes"] = JSON.stringify({
      101: { ticket: 101, tags: ["OB"], notes: "Old local", updatedAt: "2026-01-01T00:00:00Z" },
    });
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          ok: true,
          value: JSON.stringify({
            101: { ticket: 101, tags: ["FVG"], notes: "Newer remote", updatedAt: "2026-01-02T00:00:00Z" },
            202: { ticket: 202, tags: ["BOS"], notes: "Remote only", updatedAt: "2026-01-02T00:00:00Z" },
          }),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      )) as unknown as typeof fetch;

    const merged = await hydrateJournalEntriesFromServer();
    expect(merged[101]?.notes).toBe("Newer remote");
    expect(merged[202]?.notes).toBe("Remote only");
    expect(getJournalEntries()[202]?.notes).toBe("Remote only");
  });
});
