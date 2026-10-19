import { lazy, Suspense } from "react";
import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import ChatLoading from "@/components/chat/chat-loading";

const LazyChatWorkspace = lazy(() =>
  import("@/components/layout/chat-workspace").then((m) => ({
    default: m.ChatWorkspace,
  })),
);

export const Route = createFileRoute("/_desk/chat")({
  component: DeskChatLayout,
});

function DeskChatLayout() {
  const location = useLocation();
  const match = location.pathname.match(/^\/chat\/([^/?#]+)/);
  const initialThreadId = match ? match[1] : undefined;

  return (
    <>
      <Suspense fallback={<ChatLoading />}>
        <LazyChatWorkspace initialThreadId={initialThreadId} />
      </Suspense>
      <Outlet />
    </>
  );
}
