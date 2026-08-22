import { z } from "zod";
import { apiError } from "./response";

export type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; response: Response; error: string; issues: z.ZodIssue[] };

/**
 * Validates the JSON body of a request against a Zod schema.
 */
export async function validateBody<T>(
  req: Request,
  schema: z.ZodSchema<T>
): Promise<ValidationResult<T>> {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch (err: any) {
    const errorMsg = "Invalid JSON body";
    return {
      success: false,
      response: apiError(errorMsg, "VALIDATION_ERROR", 400),
      error: errorMsg,
      issues: [],
    };
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    const issueMessages = parsed.error.issues
      .map((i) => `${i.path.join(".") || "body"}: ${i.message}`)
      .join("; ");
    const errorMsg = `Validation failed: ${issueMessages}`;
    return {
      success: false,
      response: apiError(errorMsg, "VALIDATION_ERROR", 400, parsed.error.issues),
      error: errorMsg,
      issues: parsed.error.issues,
    };
  }

  return { success: true, data: parsed.data };
}

/**
 * Validates URL search query parameters against a Zod schema.
 */
export function validateQuery<T>(
  searchParams: URLSearchParams | Record<string, string | string[] | undefined>,
  schema: z.ZodSchema<T>
): ValidationResult<T> {
  const rawObj: Record<string, unknown> = {};

  if (searchParams instanceof URLSearchParams) {
    searchParams.forEach((val, key) => {
      rawObj[key] = val;
    });
  } else {
    Object.assign(rawObj, searchParams);
  }

  const parsed = schema.safeParse(rawObj);
  if (!parsed.success) {
    const issueMessages = parsed.error.issues
      .map((i) => `${i.path.join(".") || "query"}: ${i.message}`)
      .join("; ");
    const errorMsg = `Query validation failed: ${issueMessages}`;
    return {
      success: false,
      response: apiError(errorMsg, "VALIDATION_ERROR", 400, parsed.error.issues),
      error: errorMsg,
      issues: parsed.error.issues,
    };
  }

  return { success: true, data: parsed.data };
}
