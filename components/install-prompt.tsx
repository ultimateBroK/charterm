"use client";

import { useEffect, useState } from "react";
import { DownloadIcon, XIcon } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "charterm-install-dismissed";
const LEGACY_DISMISS_KEY = "chat-lab-install-dismissed";

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    if (
      isStandalone() ||
      localStorage.getItem(DISMISS_KEY) ||
      localStorage.getItem(LEGACY_DISMISS_KEY)
    ) {
      return;
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferred(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua) && !/CriOS|FxiOS/.test(ua)) setIosHint(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!deferred && !iosHint) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setDeferred(null);
    setIosHint(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Cài đặt ứng dụng"
      className="fixed inset-x-3 z-50 flex items-center gap-3 rounded-2xl border border-primary/40 bg-card/95 p-3 shadow-2xl backdrop-blur-md md:left-auto md:max-w-sm"
      style={{ bottom: "calc(5rem + env(safe-area-inset-bottom, 0px))" }}
    >
      <DownloadIcon className="size-5 shrink-0 text-primary" />
      <p className="min-w-0 flex-1 text-sm text-foreground">
        {deferred
          ? "Cài Charterm lên màn hình chính để mở toàn màn hình."
          : "Bấm Chia sẻ → “Thêm vào Màn hình chính” để cài Charterm."}
      </p>
      {deferred && (
        <button
          type="button"
          className="h-11 shrink-0 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
          onClick={async () => {
            await deferred.prompt();
            await deferred.userChoice;
            setDeferred(null);
          }}
        >
          Cài đặt
        </button>
      )}
      <button
        type="button"
        aria-label="Đóng"
        className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground"
        onClick={dismiss}
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}
