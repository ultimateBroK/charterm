"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { useEffect, useState } from "react";

import { Button } from "@/components/panelui/button";
import { useI18n } from "@/lib/i18n";

import { cn } from "@/lib/utils";

export type ThemeToggleProps = {
  className?: string;
  iconClassName?: string;
};

export function ThemeToggle({ className, iconClassName }: ThemeToggleProps = {}) {
  const { resolvedTheme, setTheme } = useTheme();
  const { t } = useI18n();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        className={className}
        aria-label={t.settings.appearance}
      >
        <SunIcon className={cn("size-4 opacity-70", iconClassName)} />
      </Button>
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className={cn("relative overflow-hidden text-muted-foreground", className)}
      aria-label={isDark ? t.theme.toLight : t.theme.toDark}
      title={isDark ? t.theme.toLight : t.theme.toDark}
      onClick={(e) => setTheme(isDark ? "light" : "dark", { event: e })}
    >
      <SunIcon
        className={cn(
          "size-4 text-muted-foreground transition-[transform,opacity] duration-200 ease-out transform-gpu",
          iconClassName,
          isDark
            ? "rotate-0 scale-100 opacity-100"
            : "-rotate-90 scale-0 opacity-0 absolute",
        )}
      />
      <MoonIcon
        className={cn(
          "size-4 text-muted-foreground transition-[transform,opacity] duration-200 ease-out transform-gpu",
          iconClassName,
          !isDark
            ? "rotate-0 scale-100 opacity-100"
            : "rotate-90 scale-0 opacity-0 absolute",
        )}
      />
    </Button>
  );
}
