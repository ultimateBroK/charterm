import { tool, zodSchema } from "ai";
import { z } from "zod";

import {
  calendarModelBrief,
  currenciesForSymbol,
  fetchEconomicCalendar,
  filterCalendarEvents,
  type CalendarEvent,
} from "@/lib/forex/calendar";
import { formatToolModelOutput } from "./shared";

const ImpactSchema = z.enum(["high", "medium", "low", "holiday"]);
const ScopeSchema = z.enum(["week", "today", "tomorrow", "next_24h", "upcoming_high"]);

const MarketCalendarInputSchema = z.object({
  currencies: z.array(z.string()).optional().describe("Filter by currencies e.g. USD, EUR, GBP."),
  minImpact: ImpactSchema.optional().describe("Minimum impact: high | medium | low (default medium)."),
  symbol: z.string().optional().describe("Auto-filter currencies for symbol (e.g. XAUUSD, EURUSD)."),
  scope: ScopeSchema.optional().describe("today (default) | week | tomorrow | next_24h | upcoming_high."),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  limit: z.number().int().min(1).max(80).optional().describe("Max events (default 40)."),
});

export type MarketCalendarInput = z.infer<typeof MarketCalendarInputSchema>;

function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function applyScope(
  events: CalendarEvent[],
  scope: z.infer<typeof ScopeSchema> | undefined,
): { events: CalendarEvent[]; scopeLabel: string } {
  const now = Date.now();
  const s = scope ?? "today";

  if (s === "week") return { events, scopeLabel: "week" };

  const utcStart = startOfUtcDay(new Date(now)).getTime();
  if (s === "today") {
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
    const start = utcStart + 24 * 3600_000;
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

  const start = utcStart - 7 * 3600_000;
  return {
    events: events.filter((e) => e.impact === "high" && new Date(e.at).getTime() >= start).slice(0, 15),
    scopeLabel: "upcoming_high",
  };
}

export async function runMarketCalendar(args: MarketCalendarInput) {
  const { currencies, minImpact, symbol, scope, fromDate, toDate, limit } = args;
  const result = await fetchEconomicCalendar();
  if ("error" in result) return { error: result.error };

  let cur = currencies?.map((c) => c.toUpperCase());
  if ((!cur || cur.length === 0) && symbol) {
    cur = currenciesForSymbol(symbol);
  }

  const effectiveMin = scope === "upcoming_high" ? ("high" as const) : (minImpact ?? "medium");

  let events = filterCalendarEvents(result.events, {
    currencies: cur,
    minImpact: effectiveMin,
    from: fromDate,
    to: toDate,
    limit: undefined,
  });

  const scoped = applyScope(events, scope);
  events = scoped.events.slice(0, limit ?? 40);

  const highImpactCount = events.filter((e) => e.impact === "high").length;
  const modelBrief = calendarModelBrief(
    events,
    cur?.length ? `Calendar ${cur.join("/")} ${scoped.scopeLabel}` : `Calendar ${scoped.scopeLabel}`,
  );

  return {
    kind: "economic_calendar" as const,
    source: result.source,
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
}

export const marketCalendarTool = tool({
  description:
    "Weekly economic calendar (TradingView, Biquote, FXEmpire). Scopes: today (default) | week | tomorrow | next_24h | upcoming_high. Defaults to Medium+High impact.",
  inputSchema: zodSchema(MarketCalendarInputSchema),
  execute: async (args: MarketCalendarInput) => runMarketCalendar(args),
  toModelOutput: ({ output }) =>
    formatToolModelOutput(output, (rec) => {
      const brief = typeof rec.modelBrief === "string" ? rec.modelBrief : JSON.stringify(rec);
      const scope = typeof rec.scope === "string" ? rec.scope : "week";
      return `${brief}. Scope=${scope}. Chỉ dùng sự kiện trong list.`;
    }),
});
