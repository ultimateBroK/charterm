import { reconcileOpenSignals } from "@/lib/signals/reconciler";
import { apiError } from "@/lib/api/response";

export async function POST(_req: Request) {
  try {
    const result = await reconcileOpenSignals();
    return Response.json({
      success: true,
      message: `Đã đối soát xong ${result.totalEvaluated} tín hiệu (Cập nhật: ${result.updatedCount}).`,
      data: result,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Signals reconcile failed";
    return apiError(message, "INTERNAL", 500);
  }
}
