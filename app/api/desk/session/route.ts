import { buildSessionNow } from "@/lib/desk";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = buildSessionNow();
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
