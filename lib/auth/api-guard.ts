import { NextResponse } from "next/server";

/**
 * Checks if an incoming HTTP request originated from localhost (loopback interface).
 */
export function isLocalhost(req: Request): boolean {
  let cleanHost = "";
  const host = req.headers.get("host");
  if (host) {
    cleanHost = host.split(":")[0].toLowerCase();
  } else {
    try {
      cleanHost = new URL(req.url).hostname.toLowerCase();
    } catch {
      cleanHost = "";
    }
  }

  const forwardedFor = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");

  const isHostLocal =
    cleanHost === "localhost" ||
    cleanHost === "127.0.0.1" ||
    cleanHost === "::1" ||
    cleanHost === "[::1]";

  if (forwardedFor) {
    const clientIp = forwardedFor.split(",")[0].trim().toLowerCase();
    if (
      clientIp !== "127.0.0.1" &&
      clientIp !== "::1" &&
      clientIp !== "::ffff:127.0.0.1" &&
      clientIp !== "localhost"
    ) {
      return false;
    }
  }

  if (
    realIp &&
    realIp !== "127.0.0.1" &&
    realIp !== "::1" &&
    realIp !== "::ffff:127.0.0.1" &&
    realIp !== "localhost"
  ) {
    return false;
  }

  return isHostLocal;
}

export type AuthResult = {
  authorized: boolean;
  isLocal: boolean;
  reason?: string;
};

/**
 * Verifies whether the request is authorized for administrative / LAN operations.
 * - Always authorized if request is from localhost.
 * - Authorized if LAN_ACCESS_PIN is configured and matched in `x-lan-pin` or Bearer token.
 * - If request is remote and LAN_ACCESS_PIN is not configured or incorrect, access is denied.
 */
export function verifyLanAccess(req: Request): AuthResult {
  const isLocal = isLocalhost(req);
  if (isLocal) {
    return { authorized: true, isLocal: true };
  }

  const lanPinEnv = process.env.LAN_ACCESS_PIN?.trim();
  const headerPin = req.headers.get("x-lan-pin")?.trim();
  const authHeader = req.headers.get("authorization")?.trim();
  const bearerPin = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : undefined;

  const providedPin = headerPin || bearerPin;

  if (lanPinEnv) {
    if (providedPin && providedPin === lanPinEnv) {
      return { authorized: true, isLocal: false };
    }
    return {
      authorized: false,
      isLocal: false,
      reason: "LAN_PIN_REQUIRED_OR_INVALID",
    };
  }

  // If no LAN_ACCESS_PIN is set in env, restrict sensitive admin access strictly to localhost
  return {
    authorized: false,
    isLocal: false,
    reason: "ADMIN_ACCESS_RESTRICTED_TO_LOCALHOST",
  };
}

/**
 * Verifies webhook secret for MT5 or external automations.
 */
export function verifyWebhookSecret(req: Request): boolean {
  const secretEnv = process.env.MT5_WEBHOOK_SECRET?.trim();
  if (!secretEnv) {
    // If no secret configured, fallback to standard LAN/local access check
    return verifyLanAccess(req).authorized;
  }

  const headerSecret = req.headers.get("x-webhook-secret")?.trim();
  const authHeader = req.headers.get("authorization")?.trim();
  const bearerSecret = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : undefined;

  const providedSecret = headerSecret || bearerSecret;
  return Boolean(providedSecret && providedSecret === secretEnv);
}

export function unauthorizedResponse(
  message = "Authentication required.",
  code = "UNAUTHORIZED"
): Response {
  return NextResponse.json(
    { ok: false, success: false, error: message, code },
    { status: 401 }
  );
}

export function forbiddenResponse(
  message = "Access forbidden. LAN PIN or localhost access required.",
  code = "FORBIDDEN"
): Response {
  return NextResponse.json(
    { ok: false, success: false, error: message, code },
    { status: 403 }
  );
}
