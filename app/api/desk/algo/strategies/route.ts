import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getAvailableAlgoCatalog } from "@/lib/algo/data-loader";
import {
  deleteAlgoStrategy,
  listAlgoStrategies,
  saveAlgoStrategy,
  updateAlgoStrategy,
} from "@/lib/algo/repository";
import { algoStrategySpecSchema } from "@/lib/algo/types";

const metricsSummarySchema = z
  .object({
    returnPct: z.number(),
    expectancyR: z.number(),
    profitFactor: z.number(),
    winRatePct: z.number(),
    maxDrawdownPct: z.number(),
    totalTrades: z.number(),
    oosExpectancyR: z.number().optional(),
    overfitRisk: z.enum(["low", "medium", "high"]).optional(),
  })
  .nullable()
  .optional();

const createSchema = z.object({
  id: z.string().optional(),
  spec: algoStrategySpecSchema,
  metrics: metricsSummarySchema,
  pinnedToTerminal: z.boolean().optional(),
});

const patchSchema = z.object({
  id: z.string().min(1),
  spec: algoStrategySpecSchema.optional(),
  metrics: metricsSummarySchema,
  pinnedToTerminal: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const symbol = url.searchParams.get("symbol") || undefined;
    const pinnedOnly = url.searchParams.get("pinned") === "1" || url.searchParams.get("pinned") === "true";

    const strategies = listAlgoStrategies({ symbol, pinnedOnly });
    const catalog = getAvailableAlgoCatalog();
    return apiSuccess({ strategies, catalog });
  } catch (err) {
    return apiError(
      err instanceof Error ? err.message : "Failed to load strategies",
      "STRATEGY_LIST_ERROR",
      500,
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid strategy payload", "VALIDATION_ERROR", 400, parsed.error.flatten());
    }
    const strategy = saveAlgoStrategy(parsed.data);
    return apiSuccess({ strategy }, { status: 201 });
  } catch (err) {
    return apiError(
      err instanceof Error ? err.message : "Failed to save strategy",
      "STRATEGY_SAVE_ERROR",
      500,
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid update payload", "VALIDATION_ERROR", 400, parsed.error.flatten());
    }
    const updated = updateAlgoStrategy(parsed.data.id, {
      spec: parsed.data.spec,
      metrics: parsed.data.metrics,
      pinnedToTerminal: parsed.data.pinnedToTerminal,
    });
    if (!updated) {
      return apiError("Strategy not found", "NOT_FOUND", 404);
    }
    return apiSuccess({ strategy: updated });
  } catch (err) {
    return apiError(
      err instanceof Error ? err.message : "Failed to update strategy",
      "STRATEGY_UPDATE_ERROR",
      500,
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    let id = url.searchParams.get("id") || "";
    if (!id) {
      try {
        const body = (await req.json()) as { id?: string };
        id = body?.id || "";
      } catch {
        // ignore empty body
      }
    }
    if (!id) {
      return apiError("Missing strategy id", "VALIDATION_ERROR", 400);
    }
    const deleted = deleteAlgoStrategy(id);
    if (!deleted) {
      return apiError("Strategy not found", "NOT_FOUND", 404);
    }
    return apiSuccess({ deleted: true, id });
  } catch (err) {
    return apiError(
      err instanceof Error ? err.message : "Failed to delete strategy",
      "STRATEGY_DELETE_ERROR",
      500,
    );
  }
}
