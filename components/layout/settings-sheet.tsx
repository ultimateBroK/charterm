"use client";

import { lazy, Suspense, useCallback, useState } from "react";
import { Settings2Icon } from "lucide-react";

import { Button } from "@/components/panelui/button";
import { Sheet } from "@/components/panelui/sheet";
import { useSettingsViewport } from "@/components/settings/use-settings-media";
import type {
  SettingsDeckId,
  SettingsTab,
} from "@/components/settings/settings-types";
import { useI18n } from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

export type { LabSettings, SettingsTab, SettingsDeckId };

const LazySettingsSheetBody = lazy(() =>
  import("./settings-sheet-body").then((m) => ({
    default: m.SettingsSheetBody,
  })),
);

export type SettingsSheetProps = {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
  modelId: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
  defaultTab?: SettingsTab;
  defaultDeck?: SettingsDeckId;
};

function SettingsSkeleton({ mode }: { mode: "drawer" | "sheet" }) {
  const { t } = useI18n();
  const skeletonBody = (
    <div className="flex h-full min-h-0 flex-col bg-popover dark:bg-background p-4 sm:p-6 gap-4 animate-pulse">
      <div className="h-10 w-56 rounded-xl bg-muted/60" />
      <div className="h-9 w-full rounded-xl bg-muted/50" />
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[200px_1fr] gap-4">
        <div className="hidden lg:block rounded-xl bg-muted/40" />
        <div className="space-y-3">
          <div className="h-28 rounded-2xl bg-muted/40" />
          <div className="h-28 rounded-2xl bg-muted/40" />
          <div className="h-24 rounded-2xl bg-muted/40" />
        </div>
      </div>
    </div>
  );

  if (mode === "sheet") {
    return (
      <Sheet.Content
        detached={false}
        showClose={false}
        className="h-[94dvh] max-h-[94dvh] w-full max-w-none rounded-t-[24px] p-0 overflow-hidden"
      >
        <Sheet.Title className="sr-only">{t.settings.title}</Sheet.Title>
        {skeletonBody}
      </Sheet.Content>
    );
  }

  return (
    <Sheet.Content
      detached={false}
      showClose={false}
      showGrabber={false}
      blur={false}
      className="w-[min(95vw,440px)] sm:w-[min(90vw,780px)] lg:w-[min(86vw,960px)] max-w-none h-full max-h-dvh rounded-l-[22px] rounded-r-none p-0 overflow-hidden border-l border-border-strong bg-popover dark:bg-background"
    >
      <Sheet.Title className="sr-only">{t.settings.title}</Sheet.Title>
      {skeletonBody}
    </Sheet.Content>
  );
}

export function SettingsSheet({
  settings,
  onChange,
  modelId,
  open,
  onOpenChange,
  trigger,
  defaultTab = "general",
  defaultDeck,
}: SettingsSheetProps) {
  const { t } = useI18n();
  const { isMobile, isDesktop } = useSettingsViewport();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(Boolean(open));

  const isControlled = open !== undefined;
  const resolvedOpen = isControlled ? open : uncontrolledOpen;
  if (resolvedOpen && !hasOpened) {
    setHasOpened(true);
  }

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (next) setHasOpened(true);
      if (!isControlled) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  const handleClose = useCallback(() => {
    handleOpenChange(false);
  }, [handleOpenChange]);

  const resolvedTrigger =
    (trigger as React.ReactElement | undefined) ?? (
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t.settings.ariaLabel}
        aria-expanded={resolvedOpen}
        className={cn(
          "transition-[color,background-color,box-shadow,transform] duration-200 active:scale-95",
          resolvedOpen
            ? "bg-primary/15 text-primary ring-1 ring-inset ring-primary/35 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
            : "text-muted-foreground",
        )}
      >
        <Settings2Icon
          className={cn(
            "size-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            resolvedOpen && "rotate-90",
          )}
        />
      </Button>
    );

  return (
    <Sheet side="right" open={resolvedOpen} onOpenChange={handleOpenChange}>
      {trigger !== null && <Sheet.Trigger render={resolvedTrigger} />}
      {hasOpened && (
        <Suspense fallback={<SettingsSkeleton mode="drawer" />}>
          <LazySettingsSheetBody
            settings={settings}
            onChange={onChange}
            modelId={modelId}
            defaultTab={defaultTab}
            defaultDeck={defaultDeck}
            mode="drawer"
            isDesktop={isDesktop}
            isMobile={isMobile}
            onClose={handleClose}
          />
        </Suspense>
      )}
    </Sheet>
  );
}
