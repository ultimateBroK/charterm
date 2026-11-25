"use client";

import { lazy, Suspense, useCallback, useState } from "react";
import { Settings2Icon } from "lucide-react";

import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Sheet } from "@/components/panelui/sheet";
import { useSettingsViewport } from "@/components/settings/use-settings-media";
import type {
  SettingsDeckId,
  SettingsTab,
} from "@/components/settings/settings-types";
import { useI18n } from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";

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

function SettingsSkeleton({ mode }: { mode: "dialog" | "sheet" }) {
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
    <Dialog.Content
      variant="plain"
      showClose={false}
      blur={true}
      className="w-[min(96vw,1060px)] max-w-[1060px] h-[min(88dvh,760px)] p-0 rounded-[22px] overflow-hidden"
    >
      <Dialog.Title className="sr-only">{t.settings.title}</Dialog.Title>
      {skeletonBody}
    </Dialog.Content>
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
      <Button variant="ghost" size="icon-sm" aria-label={t.settings.ariaLabel}>
        <Settings2Icon className="size-4" />
      </Button>
    );

  if (isMobile) {
    return (
      <Sheet side="bottom" open={resolvedOpen} onOpenChange={handleOpenChange}>
        {trigger !== null && <Sheet.Trigger render={resolvedTrigger} />}
        {hasOpened && (
          <Suspense fallback={<SettingsSkeleton mode="sheet" />}>
            <LazySettingsSheetBody
              settings={settings}
              onChange={onChange}
              modelId={modelId}
              defaultTab={defaultTab}
              defaultDeck={defaultDeck}
              mode="sheet"
              isDesktop={false}
              onClose={handleClose}
            />
          </Suspense>
        )}
      </Sheet>
    );
  }

  return (
    <Dialog open={resolvedOpen} onOpenChange={handleOpenChange}>
      {trigger !== null && <Dialog.Trigger render={resolvedTrigger} />}
      {hasOpened && (
        <Suspense fallback={<SettingsSkeleton mode="dialog" />}>
          <LazySettingsSheetBody
            settings={settings}
            onChange={onChange}
            modelId={modelId}
            defaultTab={defaultTab}
            defaultDeck={defaultDeck}
            mode="dialog"
            isDesktop={isDesktop}
            onClose={handleClose}
          />
        </Suspense>
      )}
    </Dialog>
  );
}
