"use client";

import { lazy, Suspense, useCallback, useState } from "react";
import { Settings2Icon } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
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
    <Sheet open={resolvedOpen} onOpenChange={handleOpenChange}>
      {trigger !== null && (
        <SheetTrigger asChild>
          {trigger || (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t.settings.ariaLabel}
            >
              <Settings2Icon className="size-4" />
            </Button>
          )}
        </SheetTrigger>
      )}
      {hasOpened && (
        <Suspense
          fallback={
            <SheetContent className="p-4 sm:max-w-[340px]">
              <SheetTitle className="text-base">{t.settings.title}</SheetTitle>
              <div className="mt-4 space-y-3 animate-pulse">
                <div className="h-9 rounded-lg bg-muted/50" />
                <div className="h-24 rounded-xl bg-muted/40" />
                <div className="h-24 rounded-xl bg-muted/40" />
              </div>
            </SheetContent>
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
