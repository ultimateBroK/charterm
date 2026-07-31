import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  GetWeatherInputSchema,
  WeatherConditionCodeSchema,
  WeatherWidgetPayloadSchema,
  safeParseWeatherWidgetPayload,
} from "./schema";

describe("WeatherConditionCodeSchema", () => {
  it("accepts every documented condition code", () => {
    for (const code of [
      "clear",
      "partly-cloudy",
      "cloudy",
      "overcast",
      "fog",
      "drizzle",
      "rain",
      "heavy-rain",
      "thunderstorm",
      "snow",
      "sleet",
      "hail",
      "windy",
    ]) {
      assert.equal(WeatherConditionCodeSchema.safeParse(code).success, true);
    }
  });

  it("rejects an unknown condition code", () => {
    assert.equal(WeatherConditionCodeSchema.safeParse("sunny").success, false);
  });
});

describe("GetWeatherInputSchema", () => {
  it("accepts a location with optional units", () => {
    const parsed = GetWeatherInputSchema.parse({
      location: "Tokyo",
      units: "fahrenheit",
    });
    assert.equal(parsed.location, "Tokyo");
    assert.equal(parsed.units, "fahrenheit");
  });

  it("allows units to be omitted", () => {
    const parsed = GetWeatherInputSchema.parse({ location: "Hà Nội" });
    assert.equal(parsed.units, undefined);
  });

  it("rejects an empty location", () => {
    assert.equal(GetWeatherInputSchema.safeParse({ location: "" }).success, false);
  });

  it("rejects an invalid units enum", () => {
    assert.equal(
      GetWeatherInputSchema.safeParse({ location: "X", units: "kelvin" }).success,
      false,
    );
  });
});

const VALID_PAYLOAD = {
  version: "3.1" as const,
  id: "w1",
  location: { name: "Tokyo" },
  units: { temperature: "celsius" as const },
  current: {
    temperature: 30,
    tempMin: 26,
    tempMax: 33,
    conditionCode: "partly-cloudy" as const,
  },
  forecast: [
    { label: "H.nay", tempMin: 26, tempMax: 33, conditionCode: "clear" as const },
  ],
  time: { localTimeOfDay: 0.5 },
};

describe("WeatherWidgetPayloadSchema", () => {
  it("accepts a minimal valid payload", () => {
    assert.equal(WeatherWidgetPayloadSchema.safeParse(VALID_PAYLOAD).success, true);
  });

  it("rejects a wrong version literal", () => {
    const bad = { ...VALID_PAYLOAD, version: "2.0" };
    assert.equal(WeatherWidgetPayloadSchema.safeParse(bad).success, false);
  });

  it("rejects an empty forecast array (min 1)", () => {
    const bad = { ...VALID_PAYLOAD, forecast: [] };
    assert.equal(WeatherWidgetPayloadSchema.safeParse(bad).success, false);
  });

  it("rejects a forecast longer than 7 entries (max 7)", () => {
    const bad = {
      ...VALID_PAYLOAD,
      forecast: Array.from({ length: 8 }, () => VALID_PAYLOAD.forecast[0]),
    };
    assert.equal(WeatherWidgetPayloadSchema.safeParse(bad).success, false);
  });

  it("rejects localTimeOfDay outside [0,1]", () => {
    const bad = { ...VALID_PAYLOAD, time: { localTimeOfDay: 1.5 } };
    assert.equal(WeatherWidgetPayloadSchema.safeParse(bad).success, false);
  });
});

describe("safeParseWeatherWidgetPayload", () => {
  it("returns parsed data on success", () => {
    const parsed = safeParseWeatherWidgetPayload(VALID_PAYLOAD);
    assert.ok(parsed);
    assert.equal(parsed?.location.name, "Tokyo");
  });

  it("returns null on failure", () => {
    assert.equal(safeParseWeatherWidgetPayload({ nope: true }), null);
  });
});
