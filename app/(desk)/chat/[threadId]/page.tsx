"use client";

import dynamic from "next/dynamic";
import { use } from "react";
import ChatLoading from "../loading";

const ChatWorkspaceDynamic = dynamic(
  () => import("@/components/layout/chat-workspace").then((m) => m.ChatWorkspace),
  {
    loading: () => <ChatLoading />,
    ssr: false,
  }
);

export default function ChatThreadRoute({
  params,
}: {
  params: Promise<{ threadId: string }>;
}) {
  const { threadId } = use(params);
  return <ChatWorkspaceDynamic embedInDesk={true} initialThreadId={threadId} />;
}
