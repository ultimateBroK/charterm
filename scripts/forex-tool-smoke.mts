/**
 * Live smoke-test each forex tool execute() — compact pass/fail + sample.
 */
import { analyzeForexTool, compareForexTool } from "../lib/tools/analyze-forex.ts";
import { economicCalendarTool } from "../lib/tools/economic-calendar.ts";
import { forexSessionTool } from "../lib/tools/forex-session.ts";
import { forexSmcTool } from "../lib/tools/forex-smc.ts";
import { forexCorrelationTool } from "../lib/tools/forex-correlation.ts";
import { forexFullTool } from "../lib/tools/forex-full.ts";
import { getWeatherTool } from "../lib/tools/get-weather.ts";
import { showStatsTool } from "../lib/tools/show-stats.ts";
import { runDemoCommandTool } from "../lib/tools/run-demo-command.ts";

type Row = { tool: string; ok: boolean; ms: number; summary: string; error?: string };

async function run(name: string, fn: () => Promise<unknown>): Promise<Row> {
  const t0 = Date.now();
  try {
    const out = await fn();
    const ms = Date.now() - t0;
    if (out && typeof out === "object" && "error" in (out as object)) {
      return { tool: name, ok: false, ms, summary: "", error: String((out as { error: string }).error) };
    }
    const o = out as Record<string, unknown>;
    const brief =
      typeof o.modelBrief === "string"
        ? o.modelBrief.slice(0, 220)
        : typeof o.title === "string"
          ? `title=${o.title}`
          : typeof o.command === "string"
            ? `cmd=${o.command} exit=${(o as { exitCode?: number }).exitCode}`
            : typeof o.location === "object" && o.location
              ? `weather loc=${JSON.stringify(o.location).slice(0, 80)}`
              : JSON.stringify(o).slice(0, 220);
    return { tool: name, ok: true, ms, summary: brief };
  } catch (e) {
    return {
      tool: name,
      ok: false,
      ms: Date.now() - t0,
      summary: "",
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

const exec = (tool: { execute: (args: any, opts?: any) => Promise<any> }, args: any) =>
  tool.execute(args, { toolCallId: "smoke", messages: [] });

const results: Row[] = [];

results.push(
  await run("analyze_forex", () =>
    exec(analyzeForexTool as any, {
      symbol: "XAUUSD",
      timeframe: "h1",
      lookbackDays: 7,
      chartStyle: "candle",
      intent: "strategy",
      modules: ["ema", "pivot_fib", "sr"],
    }),
  ),
);

results.push(
  await run("compare_forex", () =>
    exec(compareForexTool as any, {
      symbols: ["EURUSD", "GBPUSD", "USDJPY"],
      timeframe: "h1",
      lookbackDays: 7,
    }),
  ),
);

results.push(
  await run("economic_calendar", () =>
    exec(economicCalendarTool as any, {
      symbol: "XAUUSD",
      scope: "upcoming_high",
      limit: 10,
    }),
  ),
);

results.push(
  await run("forex_session", () =>
    exec(forexSessionTool as any, {
      symbol: "EURUSD",
      timeframe: "m15",
      lookbackDays: 2,
      includeSilverBullet: true,
    }),
  ),
);

results.push(
  await run("forex_smc", () =>
    exec(forexSmcTool as any, {
      symbol: "GBPUSD",
      timeframe: "h1",
      htfTimeframe: "h4",
      lookbackDays: 14,
    }),
  ),
);

results.push(
  await run("forex_correlation", () =>
    exec(forexCorrelationTool as any, {
      symbols: ["EURUSD", "GBPUSD", "USDJPY", "DXY"],
      timeframe: "h1",
      lookbackDays: 14,
    }),
  ),
);

results.push(
  await run("forex_full", () =>
    exec(forexFullTool as any, {
      symbol: "EURUSD",
      timeframe: "m15",
      htfTimeframe: "h1",
      calendarScope: "next_24h",
    }),
  ),
);

results.push(
  await run("get_weather", () =>
    exec(getWeatherTool as any, { location: "Hanoi", units: "celsius" }),
  ),
);

results.push(await run("show_stats", () => exec(showStatsTool as any, { title: "Smoke" })));

results.push(
  await run("run_demo_command", () =>
    exec(runDemoCommandTool as any, { command: "labctl health" }),
  ),
);

console.log(JSON.stringify({ ts: new Date().toISOString(), results }, null, 2));
const failed = results.filter((r) => !r.ok);
console.error(`\nPASS ${results.length - failed.length}/${results.length}`);
process.exit(failed.length ? 1 : 0);
