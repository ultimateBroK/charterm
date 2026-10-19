
export type ApiResponseEnvelope<T = unknown> = {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
  details?: unknown;
};

export function apiSuccess<T>(data: T, init?: ResponseInit): Response {
  // If data is already an object, merge with ok: true
  if (data && typeof data === "object" && !Array.isArray(data)) {
    return Response.json({ ok: true, ...data }, init);
  }
  return Response.json({ ok: true, data }, init);
}

export function apiError(
  message: string,
  code = "INTERNAL_ERROR",
  status = 500,
  details?: unknown,
  init?: ResponseInit
): Response {
  return Response.json(
    {
      ok: false,
      success: false,
      error: message,
      code,
      details,
    },
    { status, ...init }
  );
}

export function methodNotAllowed(allowed = ["POST"]): Response {
  return Response.json(
    {
      ok: false,
      error: `Method Not Allowed. Supported: ${allowed.join(", ")}`,
      code: "METHOD_NOT_ALLOWED",
    },
    {
      status: 405,
      headers: {
        Allow: allowed.join(", "),
      },
    }
  );
}
