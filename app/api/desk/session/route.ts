import { buildSessionNow } from "@/lib/desk";
import { createApiHandler } from "@/lib/api/handler";

export const GET = createApiHandler({
  handler: async (_input, req) => {
    const url = new URL(req.url);
    const symbol = url.searchParams.get("symbol") ?? undefined;
    const data = buildSessionNow(new Date(), symbol);
    return Response.json(data, {
      headers: {
        "Cache-Control": "private, max-age=15",
      },
    });
  },
});
