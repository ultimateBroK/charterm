import { kvGet, kvSet } from "@/lib/db/sqlite";
import { verifyLanAccess, forbiddenResponse } from "@/lib/auth/api-guard";

export const dynamic = "force-dynamic";

function getDbKey(login?: string | number | null): string {
  if (login && String(login).trim().length > 0) {
    return `mt5:risk-guard-config:${String(login).trim()}`;
  }
  return "mt5:risk-guard-config:default";
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const login = searchParams.get("login");
    const key = getDbKey(login);
    let raw = kvGet(key);

    // Fallback to default if account-specific key not found
    if (!raw && login) {
      raw = kvGet("mt5:risk-guard-config:default");
    }

    if (!raw) {
      return Response.json({ ok: true, config: null });
    }

    const config = JSON.parse(raw);
    return Response.json({ ok: true, config });
  } catch (e: any) {
    return Response.json(
      { ok: false, error: e?.message || "Failed to load risk guard config from DB" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = verifyLanAccess(req);
  if (!auth.authorized) {
    return forbiddenResponse("Truy cập bị từ chối: Cần localhost hoặc LAN PIN để lưu cấu hình vào database.");
  }

  try {
    const body = await req.json();
    if (!body || typeof body !== "object") {
      return Response.json({ ok: false, error: "Invalid payload" }, { status: 400 });
    }

    const configPayload = body.config && typeof body.config === "object" ? body.config : body;
    const { searchParams } = new URL(req.url);
    const login = body.login || configPayload.login || searchParams.get("login");
    const key = getDbKey(login);

    const cleanPayload = { ...configPayload };
    delete cleanPayload.config;

    let merged = { ...cleanPayload, login };
    const raw = kvGet(key);
    if (raw) {
      try {
        const existing = JSON.parse(raw);
        delete existing.config;
        merged = { ...existing, ...cleanPayload, login };
      } catch {}
    }

    // Remove keys that are explicitly passed as null (e.g. resetting custom target)
    for (const [k, v] of Object.entries(cleanPayload)) {
      if (v === null) {
        delete (merged as any)[k];
      }
    }

    // Persist into SQLite table kv
    kvSet(key, JSON.stringify(merged));

    // Also persist as default fallback key if login was specified
    if (login) {
      kvSet("mt5:risk-guard-config:default", JSON.stringify(merged));
    }

    return Response.json({ ok: true, config: merged });
  } catch (e: any) {
    return Response.json(
      { ok: false, error: e?.message || "Failed to save risk guard config to DB" },
      { status: 500 }
    );
  }
}
