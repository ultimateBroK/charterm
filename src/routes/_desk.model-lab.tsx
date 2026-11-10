import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const ModelLabPage = lazy(() =>
  import("@/components/desk/model-lab-page").then((m) => ({ default: m.ModelLabPage })),
);

export const Route = createFileRoute("/_desk/model-lab")({
  component: ModelLabRoute,
});

function ModelLabRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <ModelLabPage />
    </Suspense>
  );
}
