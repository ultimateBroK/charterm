// Timezone-safe: force UTC so any implicit local formatting is deterministic.
// (Every formatter here also passes an explicit `timeZone`, but we pin TZ too.)
process.env.TZ = "UTC";

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  LABEL_UTC,
  LABEL_UTC7,
  TZ_UTC,
  TZ_UTC7,
  formatDateTimePair,
  formatDateTimeRange,
  formatDateTimeSeparated,
  formatDualZoneDateTime,
  formatEventTimePair,
  formatEventTimeShortPair,
  formatFullDateTime,
  formatFullDateTimePair,
  formatFullDateTimeParts,
  formatInZone,
  formatTimePair,
  formatTimePairLine,
  formatUiDate,
  formatUiDateTime,
  groupByDateAndTime,
} from "./display";

// Fixed instant: 2024-01-15 (Mon) 08:30:45 UTC → 15:30:45 in UTC+7.
const ISO = "2024-01-15T08:30:45.000Z";
const DATE = new Date(ISO);
const MS = DATE.getTime();

test("timezone constants are the expected IANA / labels", () => {
  assert.equal(TZ_UTC, "UTC");
  assert.equal(TZ_UTC7, "Asia/Ho_Chi_Minh");
  assert.equal(LABEL_UTC, "UTC");
  assert.equal(LABEL_UTC7, "UTC+7");
});

test("formatInZone renders the wall clock for a given zone", () => {
  const opts: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  };
  assert.equal(formatInZone(DATE, TZ_UTC, opts), "08:30:45");
  assert.equal(formatInZone(DATE, TZ_UTC7, opts), "15:30:45");
});

test("formatInZone accepts Date, ISO string and epoch millis", () => {
  const opts: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hour12: false };
  assert.equal(formatInZone(ISO, TZ_UTC, opts), "08:30");
  assert.equal(formatInZone(MS, TZ_UTC, opts), "08:30");
});

test("formatInZone returns an em dash on an invalid timezone", () => {
  const opts: Intl.DateTimeFormatOptions = { hour: "2-digit" };
  assert.equal(formatInZone(DATE, "Totally/Bogus", opts), "—");
});

test("formatTimePair returns HH:MM:SS in both zones", () => {
  assert.deepEqual(formatTimePair(DATE), { utc: "08:30:45", utc7: "15:30:45" });
});

test("formatDateTimePair includes day, month and time", () => {
  const { utc, utc7 } = formatDateTimePair(DATE);
  assert.ok(utc.includes("15"));
  assert.ok(utc.includes("Jan"));
  assert.ok(utc.includes("08:30:45"));
  assert.ok(utc7.includes("15:30:45"));
});

test("formatEventTimePair includes weekday and time", () => {
  const { utc } = formatEventTimePair(ISO);
  assert.ok(utc.includes("Mon"));
  assert.ok(utc.includes("Jan"));
  assert.ok(utc.includes("08:30"));
});

test("formatEventTimeShortPair drops the weekday", () => {
  const { utc, utc7 } = formatEventTimeShortPair(MS);
  assert.ok(utc.includes("Jan"));
  assert.ok(utc.includes("08:30"));
  assert.ok(!utc.includes("Mon"));
  assert.ok(utc7.includes("15:30"));
});

test("formatTimePairLine renders a single dual-zone line", () => {
  assert.equal(formatTimePairLine(DATE), "08:30:45 UTC · 15:30:45 UTC+7");
});

test("formatTimePairLine can omit seconds", () => {
  assert.equal(formatTimePairLine(DATE, { withSeconds: false }), "08:30 UTC · 15:30 UTC+7");
});

test("default-argument formatters do not throw", () => {
  assert.equal(typeof formatTimePair().utc, "string");
  assert.equal(typeof formatDateTimePair().utc7, "string");
  assert.equal(typeof formatTimePairLine(), "string");
});

test("formatFullDateTime returns canonical YYYY-MM-DD HH:mm across Date, ISO, ms, and sec", () => {
  assert.equal(formatFullDateTime(ISO, { timeZone: TZ_UTC }), "2024-01-15 08:30");
  assert.equal(formatFullDateTime(ISO), "2024-01-15 15:30");
  assert.equal(formatFullDateTime(DATE), "2024-01-15 15:30");
  assert.equal(formatFullDateTime(MS), "2024-01-15 15:30");
  assert.equal(formatFullDateTime(Math.floor(MS / 1000)), "2024-01-15 15:30");
  assert.equal(
    formatFullDateTime(ISO, { timeZone: TZ_UTC, withSeconds: true }),
    "2024-01-15 08:30:45",
  );
  assert.equal(
    formatFullDateTime("2024-01-15T00:05:00.000Z", { timeZone: TZ_UTC }),
    "2024-01-15 00:05",
  );
  assert.equal(formatFullDateTime(null), "—");
  assert.equal(formatFullDateTime(""), "—");
  assert.equal(formatFullDateTime(0), "—");
  assert.equal(formatFullDateTime("not-a-date"), "—");
  assert.equal(formatFullDateTime(ISO, { timeZone: "Totally/Bogus" }), "—");
});

test("formatFullDateTimePair returns dual-zone YYYY-MM-DD HH:mm", () => {
  assert.deepEqual(formatFullDateTimePair(ISO), {
    utc: "2024-01-15 08:30",
    utc7: "2024-01-15 15:30",
  });
});

test("formatFullDateTimeParts and formatDateTimeSeparated separate date and time", () => {
  assert.deepEqual(formatFullDateTimeParts(ISO), { date: "2024-01-15", time: "15:30" });
  assert.deepEqual(
    formatFullDateTimeParts(ISO, { timeZone: TZ_UTC, withSeconds: true }),
    { date: "2024-01-15", time: "08:30:45" },
  );
  assert.equal(formatFullDateTimeParts(null), null);
  assert.equal(formatDateTimeSeparated(ISO), "2024-01-15 · 15:30");
  assert.equal(formatDateTimeSeparated(ISO, { timeZone: TZ_UTC, withSeconds: true }), "2024-01-15 · 08:30:45");
});

test("formatDateTimeRange merges identical dates and times", () => {
  assert.equal(
    formatDateTimeRange("2026-11-16T08:32:00.000Z", "2026-11-16T08:32:00.000Z", { timeZone: TZ_UTC, suffix: "UTC" }),
    "2026-11-16 · 08:32 UTC",
  );
  assert.equal(
    formatDateTimeRange("2026-11-16T08:32:00.000Z", "2026-11-16T10:38:00.000Z", { timeZone: TZ_UTC, suffix: "UTC" }),
    "2026-11-16 · 08:32 → 10:38 UTC",
  );
  assert.equal(
    formatDateTimeRange("2026-11-16T23:30:00.000Z", "2026-11-17T01:15:00.000Z", { timeZone: TZ_UTC, suffix: "UTC" }),
    "2026-11-16 · 23:30 → 2026-11-17 · 01:15 UTC",
  );
});

test("formatDualZoneDateTime detects shared date vs midnight boundary", () => {
  assert.deepEqual(formatDualZoneDateTime("2026-11-24T15:00:00.000Z"), {
    sharedDate: "2026-11-24",
    utc7Date: "2026-11-24",
    utc7Time: "22:00",
    utcDate: "2026-11-24",
    utcTime: "15:00",
  });
  assert.deepEqual(formatDualZoneDateTime("2026-11-24T20:00:00.000Z"), {
    sharedDate: null,
    utc7Date: "2026-11-25",
    utc7Time: "03:00",
    utcDate: "2026-11-24",
    utcTime: "20:00",
  });
});

test("groupByDateAndTime merges shared dates and shared times while preserving order", () => {
  const items = [
    { id: 1, at: "2026-11-24T15:00:00.000Z" },
    { id: 2, at: "2026-11-23T14:45:00.000Z" },
    { id: 3, at: "2026-11-23T14:45:00.000Z" },
    { id: 4, at: "2026-11-23T13:00:00.000Z" },
  ];
  const groups = groupByDateAndTime(items, (x) => x.at);
  assert.equal(groups.length, 2);
  assert.equal(groups[0]!.date, "2026-11-24");
  assert.equal(groups[0]!.totalCount, 1);
  assert.deepEqual(groups[0]!.slots, [{ time: "22:00", items: [items[0]!] }]);

  assert.equal(groups[1]!.date, "2026-11-23");
  assert.equal(groups[1]!.totalCount, 3);
  assert.equal(groups[1]!.slots.length, 2);
  assert.equal(groups[1]!.slots[0]!.time, "21:45");
  assert.deepEqual(groups[1]!.slots[0]!.items, [items[1]!, items[2]!]);
  assert.equal(groups[1]!.slots[1]!.time, "20:00");
  assert.deepEqual(groups[1]!.slots[1]!.items, [items[3]!]);
});

test("formatUiDate and formatUiDateTime render canonical ISO dates on UTC+7 by default", () => {
  assert.equal(formatUiDate("2026-11-23T18:30:00.000Z"), "2026-11-24");
  assert.equal(formatUiDate("2026-11-23T18:30:00.000Z", { timeZone: TZ_UTC }), "2026-11-23");
  assert.equal(formatUiDate(null), "—");
  assert.equal(formatUiDateTime("2026-11-23T18:30:45.000Z"), "2026-11-24 01:30");
  assert.equal(
    formatUiDateTime("2026-11-23T18:30:45.000Z", { withSeconds: true }),
    "2026-11-24 01:30:45",
  );
  assert.equal(formatUiDateTime(undefined), "—");
});
