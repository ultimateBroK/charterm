"use client";

import { lazy, Suspense, useCallback, useState } from "react";
import { Settings2Icon } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { Sheet } from "@/components/panelui/sheet";
import { useI18n } from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";
import type { SettingsTab } from "./settings-sheet-body";

export type { LabSettings };

const LazySettingsSheetBody = lazy(() =>
  import("./settings-sheet-body").then((m) => ({
    default: m.SettingsSheetBody,
  })),
);

type SettingsSheetProps = {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
  modelId: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
  defaultTab?: SettingsTab;
};

export function SettingsSheet({
  settings,
  onChange,
  modelId,
  open,
  onOpenChange,
  trigger,
  defaultTab = "general",
}: SettingsSheetProps) {
  const { t } = useI18n();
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

  return (
    <Sheet side="right" open={resolvedOpen} onOpenChange={handleOpenChange}>
      {trigger !== null && (
        <Sheet.Trigger
          render={
            (trigger as React.ReactElement | undefined) ?? (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t.settings.ariaLabel}
              >
                <Settings2Icon className="size-4" />
              </Button>
            )
          }
        />
      )}
      {hasOpened && (
        <Suspense
          fallback={
            <Sheet.Content detached={false} className="p-4 w-full sm:max-w-[340px]">
              <Sheet.Title className="text-base">{t.settings.title}</Sheet.Title>
              <div className="mt-4 space-y-3 animate-pulse">
                <div className="h-9 rounded-lg bg-muted/50" />
                <div className="h-24 rounded-xl bg-muted/40" />
                <div className="h-24 rounded-xl bg-muted/40" />
              </div>
            </Sheet.Content>
          }
        >
          <LazySettingsSheetBody
            settings={settings}
            onChange={onChange}
            modelId={modelId}
            defaultTab={defaultTab}
          />
        </Suspense>
      )}
    </Sheet>
  );
}
