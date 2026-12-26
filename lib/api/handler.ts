import { z } from "zod";
import { apiError, apiSuccess, type ApiResponseEnvelope } from "./response";
import { validateBody, validateQuery } from "./validate";

export interface CreateApiHandlerOptions<TInput, TOutput> {
  schema?: z.ZodSchema<TInput>;
  source?: "body" | "query";
  headers?: Record<string, string>;
  handler: (input: TInput, req: Request) => Promise<TOutput | Response>;
}

/**
 * Standardized API Route Handler Factory.
 * Automates:
 * - Zod schema validation (body or searchParams query)
 * - Uniform ApiResponseEnvelope formatting via apiSuccess
 * - Centralized 400 validation and 500/502 error handling
 */
export function createApiHandler<TInput = void, TOutput = unknown>(
  options: CreateApiHandlerOptions<TInput, TOutput>,
): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    try {
      let input: TInput = undefined as unknown as TInput;

      if (options.schema) {
        if (options.source === "query") {
          const url = new URL(req.url);
          const validation = validateQuery(url.searchParams, options.schema);
          if (!validation.success) {
            return validation.response;
          }
          input = validation.data;
        } else {
          const validation = await validateBody(req, options.schema);
          if (!validation.success) {
            return validation.response;
          }
          input = validation.data;
        }
      }

      const result = await options.handler(input, req);
      if (result instanceof Response) {
        return result;
      }

      return apiSuccess(result, { headers: options.headers });
    } catch (err: unknown) {
      console.error("[API Handler Error]", err);
      const message = err instanceof Error ? err.message : String(err);
      const errObj = typeof err === "object" && err !== null ? (err as { status?: unknown; code?: unknown }) : undefined;
      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      const code = typeof errObj?.code === "string" && errObj.code ? errObj.code : status === 502 ? "UPSTREAM" : "INTERNAL_ERROR";
      return apiError(message, code, status);
    }
  };
}
