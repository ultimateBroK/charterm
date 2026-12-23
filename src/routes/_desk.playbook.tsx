import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const PlaybookPage = lazy(() =>
  import("@/components/playbook/playbook-page").then((m) => ({
    default: m.PlaybookPage,
  })),
);

export const Route = createFileRoute("/_desk/playbook")({
  component: PlaybookRoute,
});

function PlaybookRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <PlaybookPage />
    </Suspense>
  );
}
