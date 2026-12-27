import { Skeleton } from "@/components/ui/skeleton";

export function ChatLoading() {
  return (
    <div className="flex h-full w-full gap-2">
      <Skeleton className="hidden md:flex h-full w-[240px] shrink-0 rounded-xl" />
      <Skeleton className="h-full min-w-0 flex-1 rounded-xl" />
    </div>
  );
}

export default ChatLoading;
