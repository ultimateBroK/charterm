import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { ForecastBundle } from "./open-meteo";
import {
  displayLocationName,
  localTimeOfDayFromIso,
  toWeatherWidgetPayload,
} from "./to-widget-payload";

function bundle(overrides: Partial<ForecastBundle> = {}): ForecastBundle {
  return {
    location: {
      name: "Tokyo",
      latitude: 35.6895,
      longitude: 139.6917,
      country: "Japan",
      admin1: "Tokyo",
      timezone: "Asia/Tokyo",
    },
    current: {
      temperature: 30.6,
      weatherCode: 2,
      windSpeed: 12,
      precipitation: 0.2,
    },
    daily: [
      { date: "2026-07-19", weatherCode: 2, tempMin: 26.4, tempMax: 33.2 },
      { date: "2026-07-20", weatherCode: 61, tempMin: 25.1, tempMax: 31.9 },
      { date: "2026-07-22", weatherCode: 0, tempMin: 24.0, tempMax: 34.0 },
    ],
    timezone: "Asia/Tokyo",
    localTimeIso: "2026-07-19T14:30",
    ...overrides,
  };
}

describe("localTimeOfDayFromIso", () => {
  it("parses HH:MM out of a local ISO string", () => {
    assert.ok(Math.abs(localTimeOfDayFromIso("2026-07-19T06:00") - 0.25) < 1e-9);
  });

  it("falls back to Date parsing when there is no T time component", () => {
    const v = localTimeOfDayFromIso("2026-07-19");
    assert.ok(v >= 0 && v <= 1);
  });

  it("returns 0.5 for an unparseable value", () => {
    assert.equal(localTimeOfDayFromIso("not-a-date"), 0.5);
  });
});

describe("displayLocationName", () => {
  it("splits a comma name and dedupes admin1/country", () => {
    const name = displayLocationName(
      bundle({
        location: {
          name: "Shibuya, Tokyo",
          latitude: 1,
          longitude: 1,
          admin1: "Tokyo",
          country: "Japan",
        },
      }),
    );
    // "Tokyo" from name and admin1 collapse; country appended
    assert.equal(name, "Shibuya, Tokyo, Japan");
  });

  it("handles a single-token name plus admin1 and country", () => {
    const name = displayLocationName(
      bundle({
        location: {
          name: "Hà Nội",
          latitude: 1,
          longitude: 1,
          admin1: "Hà Nội",
          country: "Việt Nam",
        },
      }),
    );
    assert.equal(name, "Hà Nội, Việt Nam");
  });

  it("skips empty parts", () => {
    const name = displayLocationName(
      bundle({
        location: { name: "Reykjavik", latitude: 1, longitude: 1 },
      }),
    );
    assert.equal(name, "Reykjavik");
  });
});

describe("toWeatherWidgetPayload", () => {
  it("maps a bundle to a v3.1 payload with rounding and labels", () => {
    const payload = toWeatherWidgetPayload(bundle(), {
      id: "weather-test",
      units: "celsius",
    });

    assert.equal(payload.version, "3.1");
    assert.equal(payload.id, "weather-test");
    assert.equal(payload.units.temperature, "celsius");
    assert.equal(payload.current.temperature, 31); // 30.6 rounded
    assert.equal(payload.current.tempMin, 26);
    assert.equal(payload.current.tempMax, 33);
    assert.equal(payload.current.conditionCode, "partly-cloudy");
    assert.equal(payload.current.windSpeed, 12);
    assert.equal(payload.current.precipitationLevel, "light");

    // day labels: 0 → H.nay, 1 → Mai, 2 → weekday from date
    assert.equal(payload.forecast[0]?.label, "H.nay");
    assert.equal(payload.forecast[1]?.label, "Mai");
    // 2026-07-22 is a Wednesday → "T4"
    assert.equal(payload.forecast[2]?.label, "T4");
    assert.equal(payload.forecast[1]?.conditionCode, "rain");
    assert.ok(Math.abs((payload.time.localTimeOfDay ?? 0) - 14.5 / 24) < 1e-9);
    assert.ok(typeof payload.updatedAt === "string");
  });

  it("defaults units and derives an id from coordinates", () => {
    const payload = toWeatherWidgetPayload(bundle());
    assert.equal(payload.units.temperature, "celsius");
    assert.equal(payload.id, "weather-35.6895-139.6917");
  });

  it("upgrades to windy when wind is strong and sky is clear-ish", () => {
    const payload = toWeatherWidgetPayload(
      bundle({
        current: {
          temperature: 20,
          weatherCode: 0,
          windSpeed: 55,
          precipitation: 0,
        },
      }),
    );
    assert.equal(payload.current.conditionCode, "windy");
    assert.equal(payload.current.precipitationLevel, "none");
  });

  it("falls back to current temperature when today's daily is absent", () => {
    const payload = toWeatherWidgetPayload(bundle({ daily: [] }));
    assert.equal(payload.forecast.length, 0);
    assert.equal(payload.current.tempMin, 31);
    assert.equal(payload.current.tempMax, 31);
  });
});
