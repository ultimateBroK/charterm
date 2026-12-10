import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const OrbStrategyPage = lazy(() =>
  import("@/components/desk/orb-strategy-page").then((m) => ({
    default: m.OrbStrategyPage,
  })),
);

export const Route = createFileRoute("/_desk/orb")({
  component: OrbRoute,
});

function OrbRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <OrbStrategyPage />
    </Suspense>
  );
}
