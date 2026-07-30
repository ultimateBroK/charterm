import { NextRequest } from "next/server";

import { kvGet, kvRemove, kvSet } from "@/lib/db/sqlite";

export const runtime = "nodejs";

function getScopedKey(req: NextRequest, key: string): string {
  const clientId = req.headers.get("x-client-id")?.trim() || "default";
  return `${clientId}:${key}`;
}

/**
 * AsyncStorageLike backend for assistant-ui createLocalStorageAdapter.
 * GET ?key=  → value | null
 * PUT body { key, value }
 * DELETE ?key=
 */
export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key");
  if (!key) {
    return Response.json({ error: "key required", code: "VALIDATION" }, { status: 400 });
  }
  const scopedKey = getScopedKey(req, key);
  return Response.json({ value: kvGet(scopedKey) });
}

export async function PUT(req: NextRequest) {
  let body: { key?: string; value?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid json", code: "VALIDATION" }, { status: 400 });
  }
  if (!body.key || typeof body.value !== "string") {
    return Response.json({ error: "key and value required", code: "VALIDATION" }, { status: 400 });
  }
  const scopedKey = getScopedKey(req, body.key);
  kvSet(scopedKey, body.value);
  return Response.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key");
  if (!key) {
    return Response.json({ error: "key required", code: "VALIDATION" }, { status: 400 });
  }
  const scopedKey = getScopedKey(req, key);
  kvRemove(scopedKey);
  return Response.json({ ok: true });
}
