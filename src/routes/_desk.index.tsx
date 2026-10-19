import { createFileRoute, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { UnifiedTerminalPage } from "@/components/terminal/unified-terminal-page";
import { TerminalCanvas } from "@/components/panels/terminal-canvas";
import { OverviewPage } from "@/components/desk/overview-page";
import { WatchlistPage } from "@/components/desk/watchlist-page";
import { Skeleton } from "@/components/ui/skeleton";

const DESK_V2_ENABLED =
  process.env.NEXT_PUBLIC_DESK_V2 === "1" ||
  process.env.NEXT_PUBLIC_DESK_V2 === "true";

export const Route = createFileRoute("/_desk/")({
  component: IndexPage,
});

function IndexPage() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.searchStr);
  const tab = searchParams.get("tab");

  if (DESK_V2_ENABLED) {
    if (tab === "overview") {
      return (
        <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
          <OverviewPage />
        </Suspense>
      );
    }
    if (tab === "watchlist") {
      return (
        <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
          <WatchlistPage />
        </Suspense>
      );
    }
    return (
      <Suspense fallback={<Skeleton className="h-full w-full rounded-xl" />}>
        <TerminalCanvas />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <UnifiedTerminalPage />
    </Suspense>
  );
}
