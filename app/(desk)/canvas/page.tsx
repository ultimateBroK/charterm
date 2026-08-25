import { Suspense } from "react";
import { ResearchWorkspacePage } from "@/components/workspace/research-workspace-page";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = {
  title: "Canvas & Workspace | Chart Lab",
  description: "Freeform canvas, interactive mindmap, and flowchart",
};

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <ResearchWorkspacePage />
    </Suspense>
  );
}
