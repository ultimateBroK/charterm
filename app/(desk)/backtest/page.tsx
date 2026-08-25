import { Suspense } from "react";

import { PortfolioQuantPage } from "@/components/portfolio/portfolio-quant-page";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = {
  title: "Portfolio & Backtest | Trade Desk",
  description: "Track saved AI signals, record trade outcomes, evaluate signal accuracy & win rate.",
};

export default function BacktestRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <PortfolioQuantPage />
    </Suspense>
  );
}
