import { Suspense } from "react";

import { ForecastPageComponent } from "@/components/desk/forecast-page";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = {
  title: "Price Direction Forecast | Trade Desk",
  description:
    "Auto-regression trend projection with fit strength (R²) and historical hit-rate.",
};

export default function ForecastRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <ForecastPageComponent />
    </Suspense>
  );
}
