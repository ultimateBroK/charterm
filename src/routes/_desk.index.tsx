import { createFileRoute, useLocation } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const UnifiedTerminalPage = lazy(() =>
  import("@/components/terminal/unified-terminal-page").then((m) => ({
    default: m.UnifiedTerminalPage,
  }))
);
const TerminalCanvas = lazy(() =>
  import("@/components/panels/terminal-canvas").then((m) => ({
    default: m.TerminalCanvas,
  }))
);
const OverviewPage = lazy(() =>
  import("@/components/desk/overview-page").then((m) => ({
    default: m.OverviewPage,
  }))
);
const WatchlistPage = lazy(() =>
  import("@/components/desk/watchlist-page").then((m) => ({
    default: m.WatchlistPage,
  }))
);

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
