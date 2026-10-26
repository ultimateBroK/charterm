import { createFileRoute, useLocation } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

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


export const Route = createFileRoute("/_desk/")({
  component: IndexPage,
});

function IndexPage() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.searchStr);
  const tab = searchParams.get("tab");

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
