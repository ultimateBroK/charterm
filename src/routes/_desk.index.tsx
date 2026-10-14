import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { UnifiedTerminalPage } from "@/components/terminal/unified-terminal-page";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_desk/")({
  component: IndexPage,
});

function IndexPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <UnifiedTerminalPage />
    </Suspense>
  );
}
