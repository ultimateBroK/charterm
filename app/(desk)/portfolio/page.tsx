import { Suspense } from "react";
import { PortfolioQuantPage } from "@/components/portfolio/portfolio-quant-page";
import { Skeleton } from "@/components/ui/skeleton";

export default function PortfolioRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <PortfolioQuantPage />
    </Suspense>
  );
}
