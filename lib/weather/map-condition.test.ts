import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  mapPrecipitationLevel,
  mapWmoToConditionCode,
  maybeApplyWindy,
} from "./map-condition";
import { localTimeOfDayFromIso } from "./to-widget-payload";
import { safeParseWeatherWidgetPayload } from "./schema";

describe("mapWmoToConditionCode", () => {
  it("maps clear and cloudy codes", () => {
    assert.equal(mapWmoToConditionCode(0), "clear");
    assert.equal(mapWmoToConditionCode(1), "partly-cloudy");
    assert.equal(mapWmoToConditionCode(3), "overcast");
  });

  it("maps precipitation and storms", () => {
    assert.equal(mapWmoToConditionCode(51), "drizzle");
    assert.equal(mapWmoToConditionCode(61), "rain");
    assert.equal(mapWmoToConditionCode(65), "heavy-rain");
    assert.equal(mapWmoToConditionCode(71), "snow");
    assert.equal(mapWmoToConditionCode(95), "thunderstorm");
    assert.equal(mapWmoToConditionCode(96), "hail");
  });
});

describe("maybeApplyWindy", () => {
  it("upgrades clear sky with strong wind", () => {
    assert.equal(maybeApplyWindy("clear", 45), "windy");
    assert.equal(maybeApplyWindy("rain", 50), "rain");
    assert.equal(maybeApplyWindy("clear", 10), "clear");
  });
});

describe("mapPrecipitationLevel", () => {
  it("buckets mm", () => {
    assert.equal(mapPrecipitationLevel(0), "none");
    assert.equal(mapPrecipitationLevel(0.5), "light");
    assert.equal(mapPrecipitationLevel(2), "moderate");
    assert.equal(mapPrecipitationLevel(10), "heavy");
  });
});

describe("localTimeOfDayFromIso", () => {
  it("parses local ISO without Z", () => {
    assert.ok(Math.abs(localTimeOfDayFromIso("2026-07-19T12:00") - 0.5) < 0.001);
    assert.ok(Math.abs(localTimeOfDayFromIso("2026-07-19T00:00") - 0) < 0.001);
  });
});

describe("safeParseWeatherWidgetPayload", () => {
  it("accepts a valid payload", () => {
    const parsed = safeParseWeatherWidgetPayload({
      version: "3.1",
      id: "t1",
      location: { name: "Hà Nội" },
      units: { temperature: "celsius" },
      current: {
        temperature: 30,
        tempMin: 26,
        tempMax: 33,
        conditionCode: "partly-cloudy",
      },
      forecast: [
        {
          label: "H.nay",
          tempMin: 26,
          tempMax: 33,
          conditionCode: "partly-cloudy",
        },
      ],
      time: { localTimeOfDay: 0.5 },
    });
    assert.ok(parsed);
    assert.equal(parsed?.location.name, "Hà Nội");
  });

  it("rejects invalid payload", () => {
    assert.equal(safeParseWeatherWidgetPayload({ foo: 1 }), null);
  });
});
