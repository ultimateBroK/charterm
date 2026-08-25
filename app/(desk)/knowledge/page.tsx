import { Suspense } from "react";
import { KnowledgeHubPage } from "@/components/knowledge/knowledge-hub-page";
import { Skeleton } from "@/components/ui/skeleton";

export default function KnowledgeRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <KnowledgeHubPage />
    </Suspense>
  );
}
