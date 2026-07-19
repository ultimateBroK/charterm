import { Suspense } from "react";

import { AnalyzePage } from "@/components/desk/analyze-page";
import { Skeleton } from "@/components/ui/skeleton";

export default function AnalyzeRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <AnalyzePage />
    </Suspense>
  );
}
