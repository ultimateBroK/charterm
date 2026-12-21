"use client";

import type { ReactNode } from "react";
import {
  PlayIcon,
  UploadIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from "lucide-react";

import { Button } from "@/components/panelui/button";
import { Spinner } from "@/components/panelui/spinner";
import { Label } from "@/components/panelui/label";
import { Switch } from "@/components/panelui/switch";
import {
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";

export function AudioMasterCard({
  id,
  audible,
  enabled,
  title,
  description,
  onCheckedChange,
}: {
  id: string;
  audible: boolean;
  enabled: boolean;
  title: ReactNode;
  description: ReactNode;
  onCheckedChange: (enabled: boolean) => void;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5",
        FROSTED_PANEL_CARD,
      )}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {audible ? (
          <Volume2Icon className="size-4 text-primary shrink-0" aria-hidden="true" />
        ) : (
          <VolumeXIcon
            className="size-4 text-muted-foreground shrink-0"
            aria-hidden="true"
          />
        )}
        <div className="space-y-0.5 min-w-0">
          <Label htmlFor={id} className="text-xs font-semibold block">
            {title}
          </Label>
          <p className="text-[11px] text-muted-foreground leading-snug">
            {description}
          </p>
        </div>
      </div>
      <Switch id={id} checked={enabled} onCheckedChange={onCheckedChange} />
    </div>
  );
}

export function AudioConsoleCard({
  enabled,
  children,
  className,
}: {
  enabled: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl p-3 sm:p-3.5 space-y-3 transition-opacity min-w-0",
        FROSTED_PANEL_CARD,
        !enabled && "opacity-55",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function AudioEventRow({
  switchId,
  uploadInputId,
  title,
  hint,
  checked,
  disabled,
  customName,
  isPreviewActive,
  isPreviewLoading = false,
  durationSec,
  onToggle,
  onPreview,
  onUpload,
  onClear,
  uploadTitle,
  uploadAriaLabel,
  clearTitle,
  clearAriaLabel,
  previewTitle,
  previewAriaLabel,
}: {
  switchId: string;
  uploadInputId: string;
  title: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  customName?: string;
  isPreviewActive?: boolean;
  isPreviewLoading?: boolean;
  durationSec: number;
  onToggle: (checked: boolean) => void;
  onPreview: () => void;
  onUpload: (file: File | undefined) => void;
  onClear: () => void;
  uploadTitle: string;
  uploadAriaLabel: string;
  clearTitle: string;
  clearAriaLabel: string;
  previewTitle: string;
  previewAriaLabel: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap @xs:flex-nowrap items-center justify-between gap-2 rounded-xl px-3 py-2",
        FROSTED_PANEL_SUBCARD,
      )}
    >
      <div className="min-w-0 flex-1">
        <Label htmlFor={switchId} className="text-xs font-medium leading-tight block">
          {title}
        </Label>
        <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
          {hint}
        </p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <input
          id={uploadInputId}
          type="file"
          accept="audio/*"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            onUpload(file);
          }}
        />
        {customName ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onClear}
            title={clearTitle}
            aria-label={clearAriaLabel}
            className="size-8 sm:size-7 text-muted-foreground hover:not-disabled:text-destructive"
          >
            <XIcon className="size-3.5" aria-hidden="true" />
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => document.getElementById(uploadInputId)?.click()}
            title={uploadTitle}
            aria-label={uploadAriaLabel}
            className="size-8 sm:size-7 text-muted-foreground hover:not-disabled:text-foreground"
          >
            <UploadIcon className="size-3.5" aria-hidden="true" />
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onPreview}
          title={previewTitle}
          aria-label={previewAriaLabel}
          className={cn(
            "h-8 sm:h-7 px-2 gap-1 font-mono",
            isPreviewActive
              ? "text-primary bg-primary/10"
              : "text-muted-foreground hover:not-disabled:text-primary",
          )}
        >
          {isPreviewActive && isPreviewLoading ? (
            <Spinner variant="dither" size="sm" className="size-3" aria-hidden="true" role={undefined} />
          ) : (
            <PlayIcon className="size-3" aria-hidden="true" />
          )}
          <span className="text-[10px] tabular-nums opacity-80">
            {durationSec.toFixed(1)}s
          </span>
        </Button>
        <Switch
          id={switchId}
          checked={checked}
          disabled={disabled}
          onCheckedChange={onToggle}
        />
      </div>
    </div>
  );
}
