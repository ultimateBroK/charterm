import { Suspense } from "react";

import { ChatWorkspace } from "@/components/layout/chat-workspace";
import { Skeleton } from "@/components/ui/skeleton";

export default function ChatRoute() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center p-8">
          <Skeleton className="h-full w-full max-w-[56rem] rounded-xl" />
        </div>
      }
    >
      <ChatWorkspace />
    </Suspense>
  );
}
