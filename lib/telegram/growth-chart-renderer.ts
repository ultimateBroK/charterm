/**
 * Account Growth chart renderer — server-only.
 * Uses sharp to rasterize SVG into a high-res PNG for Telegram.
 */
import sharp from "sharp";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import type { TradingOverviewData } from "@/lib/mt5/analytics";
import {
  buildGrowthChartSvg,
  GROWTH_CHART_WIDTH,
  GROWTH_CHART_HEIGHT,
} from "./growth-chart-image";

export type RenderGrowthChartOptions = {
  account: Mt5AccountSummary;
  overview: TradingOverviewData;
  language?: "vi" | "en";
};

/**
 * Render an account growth chart PNG (pure black theme, equity curve, stats grid).
 * Matches position chart crispness and rasterization parameters.
 */
export async function renderGrowthChartPng(
  opts: RenderGrowthChartOptions
): Promise<Buffer> {
  const svg = buildGrowthChartSvg({
    account: opts.account,
    overview: opts.overview,
    language: opts.language || "vi",
  });

  const svgBuffer = Buffer.from(svg.trim(), "utf-8");

  try {
    const png = await sharp(svgBuffer, {
      density: 144, // 1600x900 resolution
    })
      .png({ compressionLevel: 6, effort: 3 })
      .toBuffer();

    return png;
  } catch (err: unknown) {
    console.error("[GrowthChart] Sharp rasterization failed:", err);
    throw new Error(
      `Không thể kết xuất ảnh đồ thị tăng trưởng: ${(err instanceof Error ? err.message : undefined) || "Unknown sharp error"}`
    );
  }
}
