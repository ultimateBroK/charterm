"use client";

import dynamic from "next/dynamic";
import ChatLoading from "./loading";

const ChatWorkspaceDynamic = dynamic(
  () => import("@/components/layout/chat-workspace").then((m) => m.ChatWorkspace),
  {
    loading: () => <ChatLoading />,
    ssr: false,
  }
);

export default function ChatRoute() {
  return <ChatWorkspaceDynamic embedInDesk={true} />;
}
