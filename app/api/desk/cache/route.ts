import { NextResponse } from "next/server";
import { cacheClearAll } from "@/lib/forex/cache";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

export async function POST() {
  const result = cacheClearAll();
  return NextResponse.json({
    ok: true,
    message: "Cache cleared successfully",
    ...result,
    clearedAt: new Date().toISOString(),
  });
}

export async function GET() {
  return POST();
}
