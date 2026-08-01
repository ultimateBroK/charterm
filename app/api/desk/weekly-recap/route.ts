import { getWeeklyRecap } from "@/lib/desk/weekly-recap";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

/**
 * GET /api/desk/weekly-recap
 * Tổng hợp diễn biến tuần giao dịch: kỹ thuật OHLC watchlist + sự kiện kinh tế + tin tức.
 * - Tự động build/cập nhật sau khi thị trường đóng cửa (17:00 NY thứ Sáu).
 * - ?symbols=XAUUSD,EURUSD — giới hạn danh sách symbol.
 * - ?bypassCache=true hoặc ?force=1 — rebuild dữ liệu mới (kể cả khi đã đóng cửa).
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const symbolsRaw = url.searchParams.get("symbols");
    const symbols = symbolsRaw
      ? symbolsRaw
          .split(/[,;\s]+/)
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      : undefined;
    const refreshParam = url.searchParams.get("refresh")?.toLowerCase();
    const bypassParam = url.searchParams.get("bypassCache")?.toLowerCase();
    const forceParam = url.searchParams.get("force")?.toLowerCase();
    const bypassCache =
      refreshParam === "true" ||
      refreshParam === "1" ||
      bypassParam === "true" ||
      bypassParam === "1" ||
      forceParam === "true" ||
      forceParam === "1";

    const recap = await getWeeklyRecap({ symbols, bypassCache });
    return Response.json(recap, {
      headers: {
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Weekly recap failed";
    return Response.json(
      { error: message, code: "UPSTREAM" },
      { status: 502 },
    );
  }
}
