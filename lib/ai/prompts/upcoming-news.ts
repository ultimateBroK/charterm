/**
 * Upcoming high-impact news line for the chat system prompt.
 *
 * Injects "⚠️ Tin HIGH-impact (24h tới): …" so the model knows a release is
 * imminent and won't recommend entries into it. Fail-open: calendar error or
 * timeout → null (line simply absent). Bounded by a 1.5s race so a slow
 * first calendar fetch can never stall a chat request.
 */
import { fetchEconomicCalendar } from "@/lib/forex/calendar";

const NEWS_RACE_TIMEOUT_MS = 1500;
const LOOKAHEAD_MS = 24 * 3600_000;
const MAX_EVENTS = 3;

export async function loadUpcomingHighImpactNewsLine(
  now: Date,
): Promise<string | null> {
  try {
    const res = await Promise.race([
      fetchEconomicCalendar({ preferredSource: "forexfactory" }),
      new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), NEWS_RACE_TIMEOUT_MS),
      ),
    ]);
    if (!res || "error" in res) return null;

    const nowMs = now.getTime();
    const upcoming = res.events
      .filter((e) => e.impact === "high")
      .map((e) => ({ at: new Date(e.at).getTime(), e }))
      .filter((x) => !isNaN(x.at) && x.at >= nowMs && x.at <= nowMs + LOOKAHEAD_MS)
      .sort((a, b) => a.at - b.at)
      .slice(0, MAX_EVENTS);

    if (upcoming.length === 0) return null;

    const fmtTime = (ms: number) =>
      new Intl.DateTimeFormat("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour: "2-digit",
        minute: "2-digit",
      }).format(ms);

    return `⚠️ Tin HIGH-impact (24h tới): ${upcoming
      .map(({ at, e }) => `${e.title} (${e.currency}) ${fmtTime(at)} UTC+7`)
      .join(" | ")}`;
  } catch {
    return null;
  }
}
