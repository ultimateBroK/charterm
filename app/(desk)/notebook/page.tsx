import { Suspense } from "react";
import { ResearchWorkspacePage } from "@/components/workspace/research-workspace-page";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = {
  title: "Notebook & Workspace | Chart Lab",
  description: "Personal notebook & markdown journal",
};

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <ResearchWorkspacePage />
    </Suspense>
  );
}
