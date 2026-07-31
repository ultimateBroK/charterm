import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  fetchForecast,
  fetchWeatherForPlace,
  geocodeLocation,
  type GeoResult,
} from "./open-meteo";

// ── fetch stubbing helpers ───────────────────────────────────────
const realFetch = globalThis.fetch;

type Handler = (url: string) => Response | Promise<Response>;

function stubFetch(handler: Handler) {
  globalThis.fetch = (async (input: unknown) =>
    handler(String(input))) as typeof fetch;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

// ── geocodeLocation ──────────────────────────────────────────────

describe("geocodeLocation", () => {
  it("resolves a known location without any network call", async () => {
    let called = false;
    stubFetch(() => {
      called = true;
      return json({});
    });
    const geo = await geocodeLocation("Hà Nội");
    assert.ok(geo);
    assert.equal(geo?.name, "Hà Nội");
    assert.equal(geo?.timezone, "Asia/Ho_Chi_Minh");
    assert.equal(called, false);
  });

  it("resolves via substring match against known locations", async () => {
    let called = false;
    stubFetch(() => {
      called = true;
      return json({});
    });
    // "thoi tiet ha long hom nay" includes "ha long"
    const geo = await geocodeLocation("thoi tiet ha long hom nay");
    assert.ok(geo);
    assert.equal(geo?.name, "Hạ Long");
    assert.equal(called, false);
  });

  it("falls back to Open-Meteo search and ranks best result", async () => {
    stubFetch((url) => {
      assert.ok(url.startsWith("https://geocoding-api.open-meteo.com"));
      return json({
        results: [
          {
            name: "Tokyo Village",
            latitude: 1,
            longitude: 1,
            country: "Elsewhere",
            country_code: "US",
            feature_code: "PPL",
            population: 100,
          },
          {
            name: "Tokyo",
            latitude: 35.6895,
            longitude: 139.6917,
            country: "Japan",
            country_code: "JP",
            admin1: "Tokyo",
            feature_code: "PPLC",
            population: 9000000,
          },
        ],
      });
    });
    const geo = await geocodeLocation("Tokyo");
    assert.ok(geo);
    // best has admin1 === name so no comma suffix
    assert.equal(geo?.name, "Tokyo");
    assert.equal(geo?.country, "Japan");
    assert.equal(geo?.latitude, 35.6895);
  });

  it("appends admin1 to display name when it differs", async () => {
    stubFetch(() =>
      json({
        results: [
          {
            name: "Springfield",
            latitude: 39.8,
            longitude: -89.6,
            country: "USA",
            country_code: "US",
            admin1: "Illinois",
            feature_code: "PPLA",
            population: 100000,
          },
        ],
      }),
    );
    const geo = await geocodeLocation("Springfield");
    assert.equal(geo?.name, "Springfield, Illinois");
  });

  it("returns null when search yields no results", async () => {
    stubFetch(() => json({ results: [] }));
    const geo = await geocodeLocation("zzzznowhere");
    assert.equal(geo, null);
  });

  it("throws when the geocoding endpoint fails", async () => {
    stubFetch(() => json({}, 503));
    await assert.rejects(
      () => geocodeLocation("zzzznowhere"),
      /Geocoding failed \(503\)/,
    );
  });
});

// ── fetchForecast ────────────────────────────────────────────────

const TOKYO: GeoResult = {
  name: "Tokyo",
  latitude: 35.6895,
  longitude: 139.6917,
  country: "Japan",
  admin1: "Tokyo",
  timezone: "Asia/Tokyo",
};

describe("fetchForecast", () => {
  it("maps a full Open-Meteo forecast payload", async () => {
    stubFetch((url) => {
      assert.ok(url.startsWith("https://api.open-meteo.com/v1/forecast"));
      assert.ok(url.includes("temperature_unit=celsius"));
      return json({
        timezone: "Asia/Tokyo",
        current: {
          time: "2026-07-19T14:00",
          temperature_2m: 30,
          weather_code: 2,
          wind_speed_10m: 12,
          precipitation: 0.4,
        },
        daily: {
          time: ["2026-07-19", "2026-07-20"],
          weather_code: [2, 61],
          temperature_2m_max: [33, 31],
          temperature_2m_min: [26, 25],
        },
      });
    });

    const bundle = await fetchForecast(TOKYO, "celsius");
    assert.equal(bundle.timezone, "Asia/Tokyo");
    assert.equal(bundle.current.temperature, 30);
    assert.equal(bundle.current.precipitation, 0.4);
    assert.equal(bundle.daily.length, 2);
    assert.equal(bundle.daily[1]?.weatherCode, 61);
    assert.equal(bundle.localTimeIso, "2026-07-19T14:00");
  });

  it("requests fahrenheit and fills daily defaults from current", async () => {
    stubFetch((url) => {
      assert.ok(url.includes("temperature_unit=fahrenheit"));
      return json({
        // timezone omitted → falls back to location.timezone
        current: {
          // time omitted → localTimeIso defaults to now
          temperature_2m: 86,
          weather_code: 0,
          wind_speed_10m: 5,
          // precipitation omitted → defaults to 0
        },
        daily: {
          time: ["2026-07-19"],
          // weather_code / max / min omitted → defaults applied
        },
      });
    });

    const bundle = await fetchForecast(TOKYO, "fahrenheit");
    assert.equal(bundle.current.precipitation, 0);
    assert.equal(bundle.timezone, "Asia/Tokyo");
    assert.equal(bundle.daily[0]?.weatherCode, 3);
    assert.equal(bundle.daily[0]?.tempMin, 86);
    assert.equal(bundle.daily[0]?.tempMax, 86);
    assert.ok(typeof bundle.localTimeIso === "string");
  });

  it("throws when the forecast endpoint fails", async () => {
    stubFetch(() => json({}, 500));
    await assert.rejects(() => fetchForecast(TOKYO), /Forecast failed \(500\)/);
  });

  it("throws when current weather fields are missing", async () => {
    stubFetch(() =>
      json({
        current: { temperature_2m: 30 }, // missing weather_code / wind
        daily: {},
      }),
    );
    await assert.rejects(
      () => fetchForecast(TOKYO),
      /missing current weather fields/,
    );
  });
});

// ── fetchWeatherForPlace ─────────────────────────────────────────

describe("fetchWeatherForPlace", () => {
  it("resolves a known place then fetches its forecast", async () => {
    stubFetch((url) => {
      if (url.includes("/v1/forecast")) {
        return json({
          timezone: "Asia/Ho_Chi_Minh",
          current: {
            time: "2026-07-19T09:00",
            temperature_2m: 28,
            weather_code: 3,
            wind_speed_10m: 8,
            precipitation: 0,
          },
          daily: {
            time: ["2026-07-19"],
            weather_code: [3],
            temperature_2m_max: [31],
            temperature_2m_min: [24],
          },
        });
      }
      throw new Error(`unexpected url ${url}`);
    });

    const result = await fetchWeatherForPlace("Hà Nội");
    assert.ok(!("error" in result));
    if (!("error" in result)) {
      assert.equal(result.location.name, "Hà Nội");
      assert.equal(result.current.temperature, 28);
    }
  });

  it("returns an error object when the place cannot be geocoded", async () => {
    // both vi + en geocode calls return empty
    stubFetch((url) => {
      assert.ok(url.startsWith("https://geocoding-api.open-meteo.com"));
      return json({ results: [] });
    });

    const result = await fetchWeatherForPlace("zzzznowhere-xyz");
    assert.ok("error" in result);
    if ("error" in result) {
      assert.match(result.error, /Không tìm thấy địa điểm/);
    }
  });
});
