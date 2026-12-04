import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const AlgoLabPage = lazy(() =>
  import("@/components/desk/algo/algo-lab-page").then((m) => ({ default: m.AlgoLabPage })),
);

export const Route = createFileRoute("/_desk/algo")({
  component: AlgoLabRoute,
});

function AlgoLabRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <AlgoLabPage />
    </Suspense>
  );
}
