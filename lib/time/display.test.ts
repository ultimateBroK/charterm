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
  formatEventTimePair,
  formatEventTimeShortPair,
  formatInZone,
  formatTimePair,
  formatTimePairLine,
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
