import { tool, zodSchema } from "ai";
import { z } from "zod";

import {
  calendarModelBrief,
  currenciesForSymbol,
  fetchEconomicCalendar,
  filterCalendarEvents,
  type CalendarEvent,
} from "@/lib/forex/calendar";

const ImpactSchema = z.enum(["high", "medium", "low", "holiday"]);
const ScopeSchema = z.enum([
  "week",
  "today",
  "tomorrow",
  "next_24h",
  "upcoming_high",
]);

const InputSchema = z.object({
  currencies: z
    .array(z.string())
    .optional()
    .describe("Filter by currency codes e.g. USD, EUR, GBP"),
  minImpact: ImpactSchema.optional().describe(
    "Minimum impact: high | medium | low. Default medium (Medium & High impact news).",
  ),
  symbol: z
    .string()
    .optional()
    .describe(
      "If set (e.g. EURUSD, XAUUSD), auto-filter related currencies when currencies omitted.",
    ),
  scope: ScopeSchema.optional().describe(
    "today (default) | week | tomorrow | next_24h | upcoming_high (next high-impact only)",
  ),
  fromDate: z.string().optional().describe("Optional ISO/YYYY-MM-DD range start within week"),
  toDate: z.string().optional().describe("Optional ISO/YYYY-MM-DD range end within week"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(80)
    .optional()
    .describe("Max events to return (default 40)"),
});

const EventSchema = z.object({
  title: z.string(),
  currency: z.string(),
  at: z.string(),
  impact: z.enum(["high", "medium", "low", "holiday", "unknown"]),
  forecast: z.string().optional(),
  previous: z.string().optional(),
  actual: z.string().optional(),
});

function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function applyScope(
  events: CalendarEvent[],
  scope: z.infer<typeof ScopeSchema> | undefined,
): { events: CalendarEvent[]; scopeLabel: string } {
  const now = Date.now();
  const s = scope ?? "today";

  if (s === "week") {
    return { events, scopeLabel: "week" };
  }

  if (s === "today") {
    const utcStart = startOfUtcDay(new Date(now)).getTime();
    const start = utcStart - 7 * 3600_000;
    const end = utcStart + 24 * 3600_000;
    return {
      events: events.filter((e) => {
        const t = new Date(e.at).getTime();
        return t >= start && t < end;
      }),
      scopeLabel: "today",
    };
  }

  if (s === "tomorrow") {
    const start = startOfUtcDay(new Date(now)).getTime() + 24 * 3600_000;
    const end = start + 24 * 3600_000;
    return {
      events: events.filter((e) => {
        const t = new Date(e.at).getTime();
        return t >= start && t < end;
      }),
      scopeLabel: "tomorrow(UTC)",
    };
  }

  if (s === "next_24h") {
    const utcStart = startOfUtcDay(new Date(now)).getTime();
    const start = utcStart - 7 * 3600_000;
    const end = now + 24 * 3600_000;
    return {
      events: events.filter((e) => {
        const t = new Date(e.at).getTime();
        return t >= start && t <= end;
      }),
      scopeLabel: "next_24h",
    };
  }

  // upcoming_high: high-impact events from today onwards
  const utcStart = startOfUtcDay(new Date(now)).getTime();
  const start = utcStart - 7 * 3600_000;
  const upcoming = events
    .filter((e) => e.impact === "high" && new Date(e.at).getTime() >= start)
    .slice(0, 15);
  return { events: upcoming, scopeLabel: "upcoming_high" };
}

export const economicCalendarTool = tool({
  description:
    "Economic calendar for the current week (Forex Factory weekly feed). " +
    "Scopes: today (default) | week | tomorrow | next_24h | upcoming_high. " +
    "Defaults to Medium and High impact events for specified symbol/currencies. " +
    "Do not invent events.",
  inputSchema: zodSchema(InputSchema),
  outputSchema: zodSchema(
    z.union([
      z.object({
        kind: z.literal("economic_calendar"),
        source: z.literal("forexfactory-weekly"),
        from: z.string(),
        to: z.string(),
        cached: z.boolean().optional(),
        scope: z.string(),
        filters: z.object({
          currencies: z.array(z.string()).optional(),
          minImpact: z.string().optional(),
          symbol: z.string().optional(),
          scope: z.string().optional(),
        }),
        events: z.array(EventSchema),
        highImpactCount: z.number(),
        modelBrief: z.string(),
      }),
      z.object({ error: z.string() }),
    ]),
  ),
  execute: async (args: z.infer<typeof InputSchema>) => {
    const {
      currencies,
      minImpact,
      symbol,
      scope,
      fromDate,
      toDate,
      limit,
    } = args;
    const result = await fetchEconomicCalendar();
    if ("error" in result) return { error: result.error };

    let cur = currencies?.map((c) => c.toUpperCase());
    if ((!cur || cur.length === 0) && symbol) {
      cur = currenciesForSymbol(symbol);
    }

    // scope upcoming_high implies minImpact high; default to medium if omitted
    const effectiveMin =
      scope === "upcoming_high" ? ("high" as const) : (minImpact ?? "medium");

    let events = filterCalendarEvents(result.events, {
      currencies: cur,
      minImpact: effectiveMin,
      from: fromDate,
      to: toDate,
      limit: undefined,
    });

    const scoped = applyScope(events, scope);
    events = scoped.events;
    if (limit) events = events.slice(0, limit);
    else if (events.length > 40) events = events.slice(0, 40);

    const highImpactCount = events.filter((e) => e.impact === "high").length;
    const modelBrief = calendarModelBrief(
      events,
      cur?.length
        ? `Calendar ${cur.join("/")} ${scoped.scopeLabel}`
        : `Calendar ${scoped.scopeLabel}`,
    );

    return {
      kind: "economic_calendar" as const,
      source: "forexfactory-weekly" as const,
      from: events[0]?.at ?? result.from,
      to: events[events.length - 1]?.at ?? result.to,
      cached: result.cached,
      scope: scoped.scopeLabel,
      filters: {
        currencies: cur,
        minImpact: effectiveMin,
        symbol,
        scope: scoped.scopeLabel,
      },
      events,
      highImpactCount,
      modelBrief,
    };
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No calendar data") };
    }
    if ("error" in output) {
      return {
        type: "text",
        value: `Tool error: ${(output as { error: string }).error || "Unknown error"}`,
      };
    }
    const o = output as { modelBrief?: string; scope?: string };
    const brief = o.modelBrief ?? JSON.stringify(output);
    return {
      type: "text",
      value: `${brief || "Calendar fetched"}. Scope=${o.scope ?? "week"}. Chỉ dùng sự kiện trong list; FF feed = tuần hiện tại.`,
    };
  },
});
