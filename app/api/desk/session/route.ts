import { buildSessionNow } from "@/lib/desk";


export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const symbol = url.searchParams.get("symbol") ?? undefined;
    const data = buildSessionNow(new Date(), symbol);
    return Response.json(data, {
      headers: {
        "Cache-Control": "private, max-age=15",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Session failed";
    return Response.json(
      { error: message, code: "UPSTREAM" },
      { status: 502 },
    );
  }
}
