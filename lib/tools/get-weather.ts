import { tool, zodSchema } from "ai";
import { z } from "zod";

import { fetchWeatherForPlace } from "@/lib/weather/open-meteo";
import {
  GetWeatherInputSchema,
  WeatherWidgetPayloadSchema,
} from "@/lib/weather/schema";
import { toWeatherWidgetPayload } from "@/lib/weather/to-widget-payload";

const GetWeatherResultSchema = z.union([
  WeatherWidgetPayloadSchema,
  z.object({
    error: z.string(),
    location: z.string(),
  }),
]);

/**
 * AI SDK tool: get_weather
 * Open-Meteo lookup → WeatherWidget payload (tool-ui v3.1).
 */
export const getWeatherTool = tool({
  description:
    "Get current weather and a multi-day forecast for a city or place. " +
    "Always call this tool when the user asks about weather, temperature, or forecast. " +
    "Do not invent weather numbers.",
  inputSchema: zodSchema(GetWeatherInputSchema),
  outputSchema: zodSchema(GetWeatherResultSchema),
  execute: async ({ location, units }) => {
    const temperatureUnit = units ?? "celsius";
    const result = await fetchWeatherForPlace(location, temperatureUnit);

    if ("error" in result) {
      return { error: result.error, location };
    }

    return toWeatherWidgetPayload(result, {
      units: temperatureUnit,
      id: `weather-${slugify(location)}-${Date.now()}`,
    });
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No weather data") };
    }
    if ("error" in output) {
      return {
        type: "text",
        value: `Tool error: ${(output as { error: string }).error || "Unknown weather error"}`,
      };
    }
    return {
      type: "text",
      value: JSON.stringify(output) || "Weather fetched successfully",
    };
  },
});

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}
