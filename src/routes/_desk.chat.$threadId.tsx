import { createFileRoute } from "@tanstack/react-router";
import dynamic from "next/dynamic";
import ChatLoading from "@/app/(desk)/chat/loading";

const ChatWorkspaceDynamic = dynamic(
  () => import("@/components/layout/chat-workspace").then((m) => m.ChatWorkspace),
  {
    loading: () => <ChatLoading />,
    ssr: false,
  }
);

export const Route = createFileRoute("/_desk/chat/$threadId")({
  component: ChatThreadRoute,
});

function ChatThreadRoute() {
  const { threadId } = Route.useParams();
  return <ChatWorkspaceDynamic embedInDesk initialThreadId={threadId} />;
}
