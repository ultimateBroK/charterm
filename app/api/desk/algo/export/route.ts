import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import { generateAlgoMql5Ea, generateAlgoPineScriptV6 } from "@/lib/algo/codegen";
import { algoStrategySpecSchema } from "@/lib/algo/types";

const exportRequestSchema = z.object({
  spec: algoStrategySpecSchema,
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = exportRequestSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid strategy spec for export", "VALIDATION_ERROR", 400, parsed.error.flatten());
    }

    const spec = parsed.data.spec;
    const pineScriptV6 = generateAlgoPineScriptV6(spec);
    const mql5Ea = generateAlgoMql5Ea(spec);
    const slug = `${spec.symbol}_${spec.timeframe}_${spec.entry.trigger}`.replace(/[^a-zA-Z0-9_-]/g, "_");

    return apiSuccess({
      pineScriptV6,
      mql5Ea,
      fileNames: {
        pine: `${slug}.pine`,
        mql5: `AlgoLab_${slug}.mq5`,
      },
    });
  } catch (err) {
    return apiError(
      err instanceof Error ? err.message : "Code export failed",
      "EXPORT_ERROR",
      500,
    );
  }
}
