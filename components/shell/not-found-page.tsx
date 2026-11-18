"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/panelui/button";
import {
  NotFound,
  type NotFoundColor,
  type NotFoundEffect,
} from "@/components/panelui/not-found";
import { DEFAULT_LOCALE, detectLocale, type Locale } from "@/lib/i18n/locale";

interface NotFoundCopy {
  codeLabel: (code: string) => string;
  title: string;
  description: string;
  homeLabel: string;
  chatLabel: string;
}

const COPY: Record<Locale, NotFoundCopy> = {
  vi: {
    codeLabel: (code) => `Mã lỗi ${code}`,
    title: "Không tìm thấy trang này",
    description:
      "Đường dẫn có thể đã bị nhập sai hoặc trang đã được chuyển sang vị trí khác.",
    homeLabel: "Về bàn làm việc",
    chatLabel: "Mở AI Copilot",
  },
  en: {
    codeLabel: (code) => `Error ${code}`,
    title: "Nothing lives at this address",
    description:
      "The link may be mistyped, or the page has moved somewhere else.",
    homeLabel: "Back to terminal",
    chatLabel: "Open AI Copilot",
  },
};

export interface NotFoundPageProps {
  code?: string;
  effect?: NotFoundEffect;
  color?: NotFoundColor;
  title?: string;
  description?: string;
  label?: string;
  locale?: Locale;
}

/**
 * Full-page 404 / error screen powered by PanelUI `NotFound`.
 */
export function NotFoundPage({
  code = "404",
  effect = "scatter",
  color = "info",
  title,
  description,
  label,
  locale: localeProp,
}: NotFoundPageProps) {
  const [detectedLocale, setDetectedLocale] = useState<Locale>(
    localeProp ?? DEFAULT_LOCALE,
  );

  useEffect(() => {
    if (localeProp) {
      setDetectedLocale(localeProp);
      return;
    }
    setDetectedLocale(detectLocale());
  }, [localeProp]);

  const copy = COPY[localeProp ?? detectedLocale];

  return (
    <main className="flex min-h-dvh w-full flex-1 flex-col items-center justify-center bg-background px-4 py-12 text-foreground">
      <NotFound>
        <NotFound.Code
          code={code}
          effect={effect}
          color={color}
          label={label ?? copy.codeLabel(code)}
        />
        <NotFound.Title as="h1">{title ?? copy.title}</NotFound.Title>
        <NotFound.Description>
          {description ?? copy.description}
        </NotFound.Description>
        <NotFound.Actions>
          <Button render={<a href="/" />}>{copy.homeLabel}</Button>
          <Button variant="outline" render={<a href="/chat" />}>
            {copy.chatLabel}
          </Button>
        </NotFound.Actions>
      </NotFound>
    </main>
  );
}
