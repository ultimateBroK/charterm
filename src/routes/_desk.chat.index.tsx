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

export const Route = createFileRoute("/_desk/chat/")({
  component: ChatRoute,
});

function ChatRoute() {
  return <ChatWorkspaceDynamic embedInDesk />;
}
