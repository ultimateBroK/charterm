import { Suspense } from "react";
import { ResearchWorkspacePage } from "@/components/workspace/research-workspace-page";
import { Skeleton } from "@/components/ui/skeleton";

export default function WorkspaceRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <ResearchWorkspacePage />
    </Suspense>
  );
}
