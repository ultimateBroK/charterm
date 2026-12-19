"use client";

import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { ScrollArea } from "@/components/panelui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { FROSTED_POPOVER_SURFACE } from "@/components/panelui/frosted-surface";
import { formatDateTimeSeparated } from "@/lib/time/display";
import {
  AuiIf,
  ThreadListItemMorePrimitive,
  ThreadListItemPrimitive,
  ThreadListPrimitive,
  useAuiState,
} from "@assistant-ui/react";
import {
  ArchiveIcon,
  MessageSquareDashedIcon,
  MessageSquareIcon,
  MoreHorizontalIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  XIcon,
} from "lucide-react";
import {
  forwardRef,
  Fragment,
  useMemo,
  useState,
  type ComponentPropsWithoutRef,
  type FC,
} from "react";
import { DotMatrixLoader } from "@/components/panelui/dot-matrix";

export const ThreadList: FC<{ className?: string }> = ({ className }) => {
  const [search, setSearch] = useState("");
  const hasThreads = useAuiState((s) => s.threads.threadIds.length > 0);

  return (
    <ThreadListRoot className={cn("relative flex h-full w-full min-w-0 flex-col gap-2 p-2", className)}>
      <ThreadListNew className="w-full shrink-0" />
      {hasThreads && (
        <ThreadListSearch value={search} onValueChange={setSearch} className="shrink-0" />
      )}
      <ScrollArea className="flex-1 min-h-0 w-full" viewportClassName="pr-0.5 pb-6">
        <ThreadListItems searchQuery={hasThreads ? search : ""} />
      </ScrollArea>
    </ThreadListRoot>
  );
};

export const ThreadListSearch = forwardRef<
  HTMLInputElement,
  Omit<ComponentPropsWithoutRef<typeof Input>, "value" | "onChange"> & {
    value: string;
    onValueChange: (value: string) => void;
  }
>(({ className, value, onValueChange, ...props }, ref) => {
  const { t } = useI18n();

  return (
    <div data-slot="aui_thread-list-search" className="relative px-0.5 py-0.5">
      <SearchIcon
        data-slot="aui_thread-list-search-icon"
        className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2"
      />
      <Input
        ref={ref}
        type="search"
        name="chat_threads_search"
        id="chat-threads-search-input"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        data-lpignore="true"
        data-1p-ignore="true"
        data-bwignore="true"
        data-form-type="other"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        aria-label={t.chat.searchPlaceholder}
        placeholder={t.chat.searchPlaceholder}
        className={cn(
          "h-8 border-border/50 bg-transparent dark:border-white/[0.085] dark:bg-white/[0.03] focus-visible:bg-background dark:focus-visible:bg-black/80 focus-visible:border-primary/45 text-xs transition-[background-color,border-color] duration-150 shadow-none rounded-lg ps-7.5 pe-6 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden",
          className,
        )}
        {...props}
      />
      {value ? (
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => onValueChange("")}
          className="absolute end-1.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
        >
          <XIcon className="size-3" />
          <span className="sr-only">{t.chat.clearSearch}</span>
        </Button>
      ) : null}
    </div>
  );
});

ThreadListSearch.displayName = "ThreadListSearch";

export const ThreadListRoot: FC<
  ComponentPropsWithoutRef<typeof ThreadListPrimitive.Root>
> = ({ className, ...props }) => {
  return (
    <ThreadListPrimitive.Root
      data-slot="aui_thread-list-root"
      className={cn("flex w-full min-w-0 flex-col gap-1", className)}
      {...props}
    />
  );
};

export const ThreadListItems: FC<
  ComponentPropsWithoutRef<"div"> & { searchQuery?: string }
> = ({ className, searchQuery = "", ...props }) => {
  return (
    <div
      data-slot="aui_thread-list-items"
      className={cn("flex w-full min-w-0 flex-col gap-0.5", className)}
      {...props}
    >
      <AuiIf condition={(s) => s.threads.isLoading}>
        <ThreadListSkeleton />
      </AuiIf>
      <AuiIf condition={(s) => !s.threads.isLoading}>
        <div className="animate-in fade-in-0 duration-150 ease-out flex w-full min-w-0 flex-col gap-0.5">
          <ThreadListItemGroups searchQuery={searchQuery} />
        </div>
      </AuiIf>
    </div>
  );
};

const DAY_IN_MS = 86_400_000;

type GroupKey = "today" | "yesterday" | "prev7" | "earlier" | "recent";

const getDateGroupKey = (
  date: Date | undefined,
  startOfToday: number,
): GroupKey => {
  if (!date) return "recent";
  const time = date.getTime();
  if (time >= startOfToday) return "today";
  if (time >= startOfToday - DAY_IN_MS) return "yesterday";
  if (time >= startOfToday - 7 * DAY_IN_MS) return "prev7";
  return "earlier";
};

type ThreadListGroup = { key: GroupKey; indices: number[] };

const ThreadListItemGroups: FC<{ searchQuery?: string }> = ({
  searchQuery = "",
}) => {
  const { t } = useI18n();
  const threadIds = useAuiState((s) => s.threads.threadIds);
  const threadItems = useAuiState((s) => s.threads.threadItems);

  const query = searchQuery.trim().toLowerCase();

  const getGroupLabel = (key: GroupKey): string => {
    switch (key) {
      case "today":
        return t.chat.groupToday;
      case "yesterday":
        return t.chat.groupYesterday;
      case "prev7":
        return t.chat.groupPrevious7Days;
      case "earlier":
        return t.chat.groupEarlier;
      case "recent":
      default:
        return t.chat.groupRecent;
    }
  };

  const { filteredIndices, groups } = useMemo(() => {
    const itemsById = new Map(threadItems.map((item) => [item.id, item]));
    const dates = threadIds.map((id) => itemsById.get(id)?.lastMessageAt);
    const filteredIndices = threadIds
      .map((id, index) => ({ id, index }))
      .filter(({ id }) => {
        const item = itemsById.get(id);
        if (!item) return false;
        // Hide unsent/empty new chats (no lastMessageAt and title is default)
        const isUnsent =
          !item.lastMessageAt &&
          (!item.title || item.title === t.chat.newChat || item.title === "New Chat");
        if (isUnsent) return false;

        if (query) {
          return (item.title || t.chat.newChat)
            .toLowerCase()
            .includes(query);
        }
        return true;
      })
      .map(({ index }) => index);

    if (filteredIndices.length === 0) {
      return { filteredIndices, groups: [] };
    }

    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    ).getTime();

    const hasAnyDates = filteredIndices.some((index) => dates[index]);

    if (!hasAnyDates) {
      return {
        filteredIndices,
        groups: [{ key: "recent" as GroupKey, indices: filteredIndices }],
      };
    }

    const time = (index: number) =>
      dates[index]?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const sorted = [...filteredIndices].sort((a, b) => time(b) - time(a));

    const result: ThreadListGroup[] = [];
    for (const index of sorted) {
      const key = getDateGroupKey(dates[index], startOfToday);
      const lastGroup = result[result.length - 1];
      if (lastGroup?.key === key) {
        lastGroup.indices.push(index);
      } else {
        result.push({ key, indices: [index] });
      }
    }
    return { filteredIndices, groups: result };
  }, [threadIds, threadItems, query, t.chat.newChat]);

  if (query && filteredIndices.length === 0) {
    return (
      <div
        data-slot="aui_thread-list-empty"
        className="flex flex-col items-center justify-center gap-2 px-3 py-8 text-center text-muted-foreground/70"
      >
        <MessageSquareDashedIcon className="size-8 stroke-1 text-muted-foreground/75" />
        <span className="text-xs">{t.chat.noChatsFound}</span>
      </div>
    );
  }

  if (filteredIndices.length === 0) {
    return (
      <div
        data-slot="aui_thread-list-empty-yet"
        className="flex flex-col items-center justify-center gap-2 px-3 py-8 text-center text-muted-foreground/70"
      >
        <MessageSquareIcon className="size-8 stroke-1 text-muted-foreground/75" />
        <span className="text-xs">{t.chat.noChatsYet}</span>
      </div>
    );
  }

  return groups.map((group) => (
    <Fragment key={group.key}>
      <div
        data-slot="aui_thread-list-group-label"
        className="sticky top-0 z-10 bg-sidebar/90 dark:bg-black/82 backdrop-blur-md text-foreground/65 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 border-b border-border/25 dark:border-white/[0.06] mb-1"
      >
        <span>{getGroupLabel(group.key)}</span>
        <span className="text-[10px] font-medium text-muted-foreground">
          ({group.indices.length})
        </span>
      </div>
      {group.indices.map((index) => (
        <ThreadListPrimitive.ItemByIndex
          key={threadIds[index]}
          index={index}
          components={{ ThreadListItem }}
        />
      ))}
    </Fragment>
  ));
};

export const ThreadListNew = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<typeof Button> & { labelClassName?: string }
>(({ className, labelClassName, children, ...props }, ref) => {
  const { t } = useI18n();

  return (
    <ThreadListPrimitive.New asChild>
      <Button
        ref={ref}
        variant="outline"
        size="sm"
        fullWidth
        data-slot="aui_thread-list-new"
        className={cn(
          "group relative justify-start gap-2 px-2.5 text-xs font-semibold backdrop-blur-none shadow-none dark:border-white/[0.09] dark:bg-white/[0.03] dark:hover:not-disabled:bg-white/[0.06] hover:not-disabled:border-primary/40",
          className,
        )}
        {...props}
      >
        {children ?? (
          <>
            <span
              data-slot="aui_thread-list-new-icon"
              className="flex size-4 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-2xs group-hover:scale-105 transition-transform shrink-0"
            >
              <PlusIcon className="size-2.5 stroke-[2.5]" />
            </span>
            <span
              data-slot="aui_thread-list-new-label"
              className={cn("whitespace-nowrap font-semibold text-foreground group-hover:text-primary transition-colors", labelClassName)}
            >
              {t.chat.newChat}
            </span>
          </>
        )}
      </Button>
    </ThreadListPrimitive.New>
  );
});

ThreadListNew.displayName = "ThreadListNew";

const ThreadListSkeleton: FC = () => {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-1.5 p-1 animate-in fade-in-0 duration-200">
      <div className="flex items-center gap-2 px-2 py-1 text-xs text-muted-foreground/70">
        <DotMatrixLoader pattern="stream" size={14} className="text-primary shrink-0" />
        <span className="font-mono text-[11px]">{t.chat.loadingChats}</span>
      </div>
      {Array.from({ length: 4 }, (_, i) => (
        <div
          key={i}
          role="status"
          aria-label={t.chat.loadingChats}
          data-slot="aui_thread-list-skeleton-wrapper"
          className="flex h-8 items-center rounded-lg bg-muted/20 px-2.5 gap-2"
          style={{ opacity: 1 - i * 0.18 }}
        >
          <Skeleton className="size-3.5 rounded-full shrink-0" />
          <Skeleton
            data-slot="aui_thread-list-skeleton"
            className="h-3 w-full rounded-md"
          />
        </div>
      ))}
    </div>
  );
};

function formatThreadDate(date: Date | undefined) {
  if (!date) return "";
  return formatDateTimeSeparated(date, { fallback: "" });
}

export const ThreadListItem: FC = () => {
  const { t } = useI18n();
  const rawTitle = useAuiState((s) => s.threadListItem?.title);
  const lastMessageAt = useAuiState((s) => s.threadListItem?.lastMessageAt);
  const formattedDate = useMemo(() => formatThreadDate(lastMessageAt), [lastMessageAt]);

  const cleanTitle = useMemo(() => {
    if (!rawTitle) return undefined;
    // Clean up hardcoded '...' if saved with length <= 50 by old generator
    if (rawTitle.endsWith("...") && rawTitle.length <= 50) {
      return rawTitle.slice(0, -3).trim();
    }
    return rawTitle;
  }, [rawTitle]);

  return (
    <ThreadListItemPrimitive.Root
      data-slot="aui_thread-list-item"
      title={rawTitle || t.chat.newChat}
      className="group relative flex h-8.5 w-full min-w-0 items-center rounded-lg px-2 transition-colors duration-150 focus-visible:outline-none hover:bg-accent/55 dark:hover:bg-white/[0.045] focus-visible:bg-accent/55 dark:focus-visible:bg-white/[0.045] data-active:bg-primary/[0.09] has-focus-visible:bg-accent/55 dark:has-focus-visible:bg-white/[0.045] has-data-[state=open]:bg-accent/55 dark:has-data-[state=open]:bg-white/[0.045] select-none cursor-pointer"
    >
      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-3.5 rounded-r-full bg-primary opacity-0 group-data-active:opacity-100 transition-opacity duration-150" />
      
      <ThreadListItemPrimitive.Trigger
        data-slot="aui_thread-list-item-trigger"
        className="focus-visible:ring-ring/50 flex h-full min-w-0 flex-1 items-center gap-2 rounded-md text-start outline-none pe-1 group-hover:pe-7 group-has-focus-visible:pe-7 group-has-data-[state=open]:pe-7 group-data-active:pe-7"
      >
        <MessageSquareIcon className="size-3.5 shrink-0 text-muted-foreground/70 group-hover:text-primary group-data-active:text-primary transition-colors stroke-[2] ms-0.5" />
        
        <span
          data-slot="aui_thread-list-item-title"
          className="min-w-0 flex-1 truncate text-xs font-medium text-foreground/85 group-hover:text-foreground group-data-active:text-foreground group-data-active:font-semibold transition-colors"
        >
          {cleanTitle ?? <ThreadListItemPrimitive.Title fallback={t.chat.newChat} />}
        </span>
        
        {formattedDate ? (
          <span className="ml-1 shrink-0 text-[10px] text-muted-foreground group-data-active:text-foreground group-hover:hidden group-data-active:group-hover:hidden font-mono font-medium">
            {formattedDate}
          </span>
        ) : null}
      </ThreadListItemPrimitive.Trigger>

      <ThreadListItemMore formattedDate={formattedDate} />
    </ThreadListItemPrimitive.Root>
  );
};

const ThreadListItemMore: FC<{ formattedDate?: string }> = ({ formattedDate }) => {
  const { t } = useI18n();

  return (
    <ThreadListItemMorePrimitive.Root sharedFocusGroup>
      <ThreadListItemMorePrimitive.Trigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          data-slot="aui_thread-list-item-more"
          className="data-[state=open]:bg-accent absolute end-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 group-has-focus-visible:opacity-100 group-data-active:opacity-100 data-[state=open]:opacity-100 transition-opacity text-muted-foreground"
        >
          <MoreHorizontalIcon className="size-3.5" />
          <span className="sr-only">{t.chat.moreOptions}</span>
        </Button>
      </ThreadListItemMorePrimitive.Trigger>
      <ThreadListItemMorePrimitive.Content
        side="right"
        align="start"
        sideOffset={6}
        data-slot="aui_thread-list-item-more-content"
        className={cn(
          "data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:animate-out data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 min-w-36 overflow-hidden rounded-xl p-1.5",
          FROSTED_POPOVER_SURFACE,
        )}
      >
        {formattedDate ? (
          <div className="px-2.5 py-1.5 text-[10px] font-medium text-muted-foreground border-b border-border/15 mb-1 flex items-center justify-between">
            <span>{t.chat.created}</span>
            <span className="font-mono text-foreground/80">{formattedDate}</span>
          </div>
        ) : null}
        <ThreadListItemPrimitive.Archive asChild>
          <ThreadListItemMorePrimitive.Item
            data-slot="aui_thread-list-item-more-item"
            className="hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs outline-none select-none transition-colors"
          >
            <ArchiveIcon className="size-3.5 text-muted-foreground" />
            {t.chat.archive}
          </ThreadListItemMorePrimitive.Item>
        </ThreadListItemPrimitive.Archive>
        <ThreadListItemPrimitive.Delete asChild>
          <ThreadListItemMorePrimitive.Item
            data-slot="aui_thread-list-item-more-item"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive focus:bg-destructive/10 focus:text-destructive flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs outline-none select-none transition-colors"
          >
            <TrashIcon className="size-3.5" />
            {t.chat.delete}
          </ThreadListItemMorePrimitive.Item>
        </ThreadListItemPrimitive.Delete>
      </ThreadListItemMorePrimitive.Content>
    </ThreadListItemMorePrimitive.Root>
  );
};
