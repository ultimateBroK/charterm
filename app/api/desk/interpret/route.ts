import { interpretDeskAnalysis, type InterpretInput } from "@/lib/desk/interpret";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  let body: InterpretInput | null = null;
  try {
    body = (await req.json()) as InterpretInput;
    if (!body?.symbol || !body?.timeframe || body.last == null || !body.smc) {
      return Response.json(
        { error: "Missing symbol, timeframe, last, or smc payload", code: "VALIDATION" },
        { status: 400 },
      );
    }
    if (!body.indicators?.ema) {
      return Response.json(
        { error: "Missing indicators.ema", code: "VALIDATION" },
        { status: 400 },
      );
    }

    const data = await interpretDeskAnalysis({
      symbol: String(body.symbol),
      timeframe: String(body.timeframe),
      last: Number(body.last),
      decimals: Number(body.decimals ?? 2),
      changePct:
        body.changePct != null ? Number(body.changePct) : undefined,
      trend: body.trend,
      locale: body.locale === "en" ? "en" : "vi",
      bars: Array.isArray(body.bars) ? body.bars : undefined,
      indicators: body.indicators,
      smc: body.smc,
      // Forward context layers so clients can feed sessions/calendar/correlations
      // into the confluence score (previously silently dropped).
      sessions: body.sessions ?? null,
      calendar: body.calendar ?? null,
      correlations: body.correlations ?? null,
    });

    return Response.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "AI interpretation failed";
    console.error("[desk/interpret]", message);
    return Response.json(
      {
        error: message,
        code: "UPSTREAM",
        hint:
          body?.locale === "en"
            ? "Check DEEPSEEK_API_KEY and connection to DeepSeek."
            : "Kiểm tra DEEPSEEK_API_KEY và kết nối tới DeepSeek.",
      },
      { status: 502 },
    );
  }
}
