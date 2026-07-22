import { Suspense } from "react";

import { BacktestPageComponent } from "@/components/desk/backtest-page";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = {
  title: "Backtest & Trade Journal | Trade Desk",
  description: "Track saved AI signals, record trade outcomes, evaluate signal accuracy & win rate.",
};

export default function BacktestRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <BacktestPageComponent />
    </Suspense>
  );
}
