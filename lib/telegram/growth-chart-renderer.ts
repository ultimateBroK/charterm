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
      density: 288, // 2x density (3200x1800 output)
    })
      .resize(GROWTH_CHART_WIDTH * 2, GROWTH_CHART_HEIGHT * 2, { kernel: "lanczos3" })
      .png({ compressionLevel: 9, adaptiveFiltering: true })
      .toBuffer();

    return png;
  } catch (primaryErr: any) {
    console.warn(
      "[GrowthChart] High-density sharp rasterization failed, attempting standard-density fallback:",
      primaryErr?.message
    );
    try {
      const fallbackPng = await sharp(svgBuffer, { density: 144 })
        .png({ compressionLevel: 6 })
        .toBuffer();
      return fallbackPng;
    } catch (fallbackErr: any) {
      console.error("[GrowthChart] Sharp fallback rasterization also failed:", fallbackErr);
      throw new Error(
        `Không thể kết xuất ảnh đồ thị tăng trưởng: ${fallbackErr?.message || primaryErr?.message}`
      );
    }
  }
}
