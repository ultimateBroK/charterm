import { z } from "zod";

/** Zod schema aligned with tool-ui WeatherWidgetPayload (version 3.1). */
export const WeatherConditionCodeSchema = z.enum([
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
]);

export const WeatherWidgetPayloadSchema = z.object({
  version: z.literal("3.1"),
  id: z.string(),
  location: z.object({ name: z.string() }),
  units: z.object({
    temperature: z.enum(["celsius", "fahrenheit"]),
  }),
  current: z.object({
    temperature: z.number(),
    tempMin: z.number(),
    tempMax: z.number(),
    conditionCode: WeatherConditionCodeSchema,
    windSpeed: z.number().optional(),
    precipitationLevel: z
      .enum(["none", "light", "moderate", "heavy"])
      .optional(),
    visibility: z.number().optional(),
  }),
  forecast: z
    .array(
      z.object({
        label: z.string(),
        tempMin: z.number(),
        tempMax: z.number(),
        conditionCode: WeatherConditionCodeSchema,
      }),
    )
    .min(1)
    .max(7),
  time: z.object({
    timeBucket: z.number().min(0).max(11).optional(),
    localTimeOfDay: z.number().min(0).max(1).optional(),
  }),
  updatedAt: z.string().optional(),
});

export type ParsedWeatherWidgetPayload = z.infer<
  typeof WeatherWidgetPayloadSchema
>;

export function safeParseWeatherWidgetPayload(
  input: unknown,
): ParsedWeatherWidgetPayload | null {
  const result = WeatherWidgetPayloadSchema.safeParse(input);
  return result.success ? result.data : null;
}

export const GetWeatherInputSchema = z.object({
  location: z
    .string()
    .min(1)
    .describe("City or place name, e.g. Hà Nội, Tokyo, Ho Chi Minh City"),
  units: z
    .enum(["celsius", "fahrenheit"])
    .optional()
    .describe("Temperature unit. Default celsius."),
});
