import { z } from "zod";
import { kvGet, kvGetFallback, kvGetMergedThreads, kvRemove, kvSet } from "@/lib/db/sqlite";
import { verifyLanAccess, forbiddenResponse } from "@/lib/auth/api-guard";
import { validateBody, validateQuery } from "@/lib/api/validate";
import { apiError, apiSuccess } from "@/lib/api/response";


const StorageKeyQuerySchema = z.object({
  key: z.string().min(1).max(256),
});

const StoragePutBodySchema = z.object({
  key: z.string().min(1).max(256),
  value: z.string(),
});

function getSanitizedClientId(req: Request): string {
  const raw = req.headers.get("x-client-id")?.trim() || "default";
  // Only allow alphanumeric, dash, and underscore
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "default";
}

function getScopedKey(req: Request, key: string): string {
  const clientId = getSanitizedClientId(req);
  return `${clientId}:${key}`;
}

/**
 * AsyncStorageLike backend for assistant-ui createLocalStorageAdapter.
 * GET ?key=  → value | null
 * PUT body { key, value }
 * DELETE ?key=
 */
export async function GET(req: Request) {
  const auth = verifyLanAccess(req);
  if (!auth.authorized) {
    return forbiddenResponse("Truy cập storage yêu cầu localhost hoặc LAN PIN.");
  }

  const { searchParams } = new URL(req.url);
  const validation = validateQuery(searchParams, StorageKeyQuerySchema);
  if (!validation.success) {
    return validation.response;
  }

  try {
    const { key } = validation.data;
    const scopedKey = getScopedKey(req, key);
    let value = kvGet(scopedKey);

    if (key === "charterm:threads" || key === "chat-lab:threads") {
      let parsed: unknown[] = [];
      try {
        if (value) parsed = JSON.parse(value);
      } catch {
        /* ignore */
      }

      if (!value || (Array.isArray(parsed) && parsed.length === 0)) {
        const merged = kvGetMergedThreads("charterm:threads");
        if (merged) {
          value = merged;
          kvSet(scopedKey, merged);
        }
      }
    } else if (!value) {
      let fallback = kvGetFallback(key);
      if (!fallback && key.startsWith("charterm:")) {
        const legacyKey = `chat-lab:${key.slice("charterm:".length)}`;
        fallback = kvGet(getScopedKey(req, legacyKey)) ?? kvGetFallback(legacyKey);
      }
      if (fallback) {
        value = fallback;
        kvSet(scopedKey, fallback);
      }
    }

    return Response.json({ ok: true, value });
  } catch (err: any) {
    return apiError(err?.message || "Storage read failed", "STORAGE_ERROR", 500);
  }
}

export async function PUT(req: Request) {
  const auth = verifyLanAccess(req);
  if (!auth.authorized) {
    return forbiddenResponse("Truy cập storage yêu cầu localhost hoặc LAN PIN.");
  }

  const validation = await validateBody(req, StoragePutBodySchema);
  if (!validation.success) {
    return validation.response;
  }

  try {
    const { key, value } = validation.data;
    const scopedKey = getScopedKey(req, key);
    kvSet(scopedKey, value);
    return apiSuccess({ ok: true });
  } catch (err: any) {
    return apiError(err?.message || "Storage write failed", "STORAGE_ERROR", 500);
  }
}

export async function DELETE(req: Request) {
  const auth = verifyLanAccess(req);
  if (!auth.authorized) {
    return forbiddenResponse("Truy cập storage yêu cầu localhost hoặc LAN PIN.");
  }

  const { searchParams } = new URL(req.url);
  const validation = validateQuery(searchParams, StorageKeyQuerySchema);
  if (!validation.success) {
    return validation.response;
  }

  try {
    const { key } = validation.data;
    const scopedKey = getScopedKey(req, key);
    kvRemove(scopedKey);
    if (key.startsWith("charterm:")) {
      const legacyKey = `chat-lab:${key.slice("charterm:".length)}`;
      kvRemove(getScopedKey(req, legacyKey));
    }
    return apiSuccess({ ok: true });
  } catch (err: any) {
    return apiError(err?.message || "Storage delete failed", "STORAGE_ERROR", 500);
  }
}
