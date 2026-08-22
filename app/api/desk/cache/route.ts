import { NextResponse } from "next/server";
import { cacheClearAll } from "@/lib/forex/cache";
import { verifyLanAccess, forbiddenResponse } from "@/lib/auth/api-guard";
import { methodNotAllowed } from "@/lib/api/response";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

export async function POST(req: Request) {
  try {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Xóa cache yêu cầu truy cập từ localhost hoặc mã PIN LAN.");
    }

    const result = cacheClearAll();
    return NextResponse.json({
      ok: true,
      message: "Cache cleared successfully",
      ...result,
      clearedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to clear cache", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}

export async function GET() {
  return methodNotAllowed(["POST"]);
}
