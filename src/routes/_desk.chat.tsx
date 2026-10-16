import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import dynamic from "next/dynamic";
import ChatLoading from "@/components/chat/chat-loading";

const ChatWorkspaceDynamic = dynamic(
  () => import("@/components/layout/chat-workspace").then((m) => m.ChatWorkspace),
  {
    loading: () => <ChatLoading />,
    ssr: false,
  }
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
      <ChatWorkspaceDynamic embedInDesk initialThreadId={initialThreadId} />
      <Outlet />
    </>
  );
}
