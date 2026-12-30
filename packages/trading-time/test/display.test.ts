import { expect, test } from "bun:test";
import { formatTimePair } from "../src";

test("UTC+7 wraps at midnight", () => {
  expect(formatTimePair("2026-02-18T17:15:00Z")).toEqual({ utc: "17:15:00", utc7: "00:15:00" });
});
