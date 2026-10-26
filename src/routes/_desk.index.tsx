import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const TerminalCanvas = lazy(() =>
  import("@/components/panels/terminal-canvas").then((m) => ({
    default: m.TerminalCanvas,
  }))
);

export const Route = createFileRoute("/_desk/")({
  component: IndexPage,
});

function IndexPage() {
  return (
    <Suspense fallback={<Skeleton className="h-full w-full rounded-xl" />}>
      <TerminalCanvas />
    </Suspense>
  );
}
