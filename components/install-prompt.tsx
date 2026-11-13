"use client";

import { useEffect, useState } from "react";
import { CheckIcon, DownloadIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/panelui/button";
import { useI18n } from "@/lib/i18n";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let initialized = false;
let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) && !/CriOS|FxiOS/.test(ua);
}

export function initPwaInstallListener(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });
}

/**
 * In-settings PWA install control (replaces the old fixed bottom overlay).
 */
export function InstallAppSection() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    deferredPrompt,
  );
  const [standalone, setStandalone] = useState(false);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    initPwaInstallListener();
    setStandalone(isStandaloneMode());
    setIosHint(isIosSafari());
    setDeferred(deferredPrompt);

    const onUpdate = () => {
      setDeferred(deferredPrompt);
      setStandalone(isStandaloneMode());
    };
    listeners.add(onUpdate);
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  return (
    <div className="glass-inset flex items-center justify-between gap-3 rounded-xl px-3.5 py-2">
      <div className="space-y-0.5 min-w-0">
        <div className="flex items-center gap-1.5">
          <DownloadIcon className="size-3.5 text-primary shrink-0" />
          <span className="text-xs font-semibold">
            {isVi ? "Cài ứng dụng (PWA)" : "Install App (PWA)"}
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground leading-tight">
          {standalone
            ? isVi
              ? "Đang chạy ở chế độ ứng dụng độc lập."
              : "Running in standalone app mode."
            : deferred
              ? isVi
                ? "Cài Charterm lên màn hình chính để mở toàn màn hình."
                : "Install Charterm to your home screen for full-screen desk."
              : iosHint
                ? isVi
                  ? "Bấm Chia sẻ → “Thêm vào Màn hình chính” để cài."
                  : "Tap Share → “Add to Home Screen” to install."
                : isVi
                  ? "Mở menu trình duyệt để cài Charterm lên thiết bị."
                  : "Use your browser menu to install Charterm."}
        </p>
      </div>

      {standalone ? (
        <Badge
          variant="secondary"
          className="inline-flex items-center gap-1 text-[11px] shrink-0"
        >
          <CheckIcon className="size-3 text-bull" />
          {isVi ? "Đã cài" : "Installed"}
        </Badge>
      ) : deferred ? (
        <Button
          type="button"
          size="sm"
          className="h-7 px-2.5 text-[11px] font-semibold shrink-0"
          onClick={async () => {
            await deferred.prompt();
            await deferred.userChoice;
            deferredPrompt = null;
            notify();
          }}
        >
          {isVi ? "Cài đặt" : "Install"}
        </Button>
      ) : null}
    </div>
  );
}

/** Kept as no-op export for backwards compatibility; install lives in SettingsSheet. */
export function InstallPrompt() {
  return null;
}
