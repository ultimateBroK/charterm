import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const MacroIntelligencePage = lazy(() =>
  import("@/components/macro/macro-intelligence-page").then((m) => ({
    default: m.MacroIntelligencePage,
  }))
);

export const Route = createFileRoute("/_desk/macro")({
  component: MacroRoute,
});

function MacroRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <MacroIntelligencePage />
    </Suspense>
  );
}
