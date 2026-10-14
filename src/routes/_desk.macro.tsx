import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { MacroIntelligencePage } from "@/components/macro/macro-intelligence-page";
import { Skeleton } from "@/components/ui/skeleton";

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
