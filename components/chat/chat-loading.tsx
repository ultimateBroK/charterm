export function ChatLoading() {
  return (
    <div className="flex h-full w-full animate-pulse gap-2">
      {/* Thread rail skeleton */}
      <div className="hidden md:flex h-full w-[240px] shrink-0 rounded-xl bg-muted/30" />
      {/* Main chat area skeleton */}
      <div className="flex h-full min-w-0 flex-1 flex-col gap-2">
        <div className="h-full w-full rounded-xl bg-muted/30" />
      </div>
    </div>
  );
}

export default ChatLoading;
