import { Suspense } from "react";
import { MacroIntelligencePage } from "@/components/macro/macro-intelligence-page";
import { Skeleton } from "@/components/ui/skeleton";

export default function CorrelationRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <MacroIntelligencePage />
    </Suspense>
  );
}
