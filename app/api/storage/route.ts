import { NextRequest } from "next/server";

import { kvGet, kvRemove, kvSet } from "@/lib/db/sqlite";

export const runtime = "nodejs";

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
  return Response.json({ value: kvGet(key) });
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
  kvSet(body.key, body.value);
  return Response.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key");
  if (!key) {
    return Response.json({ error: "key required", code: "VALIDATION" }, { status: 400 });
  }
  kvRemove(key);
  return Response.json({ ok: true });
}
