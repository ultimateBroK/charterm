import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import ChatLoading from "@/app/(desk)/chat/loading";

const ChatWorkspace = lazy(() =>
  import("@/components/layout/chat-workspace").then((m) => ({
    default: m.ChatWorkspace,
  }))
);

export const Route = createFileRoute("/_desk/chat/$threadId")({
  component: ChatThreadRoute,
});

function ChatThreadRoute() {
  const { threadId } = Route.useParams();
  return (
    <Suspense fallback={<ChatLoading />}>
      <ChatWorkspace embedInDesk initialThreadId={threadId} />
    </Suspense>
  );
}
