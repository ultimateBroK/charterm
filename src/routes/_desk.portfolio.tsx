import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const PortfolioQuantPage = lazy(() =>
  import("@/components/portfolio/portfolio-quant-page").then((m) => ({
    default: m.PortfolioQuantPage,
  }))
);

export const Route = createFileRoute("/_desk/portfolio")({
  component: PortfolioRoute,
});

function PortfolioRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <PortfolioQuantPage />
    </Suspense>
  );
}
