import { Suspense } from "react";
import { UnifiedTerminalPage } from "@/components/terminal/unified-terminal-page";
import { Skeleton } from "@/components/ui/skeleton";

export default function WatchlistRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <UnifiedTerminalPage />
    </Suspense>
  );
}
