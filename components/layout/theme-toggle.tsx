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
        size="icon"
        className={cn("size-8", className)}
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
      size="icon"
      className={cn("relative size-8 overflow-hidden text-muted-foreground hover:text-foreground transition-colors", className)}
      aria-label={isDark ? t.theme.toLight : t.theme.toDark}
      title={isDark ? t.theme.toLight : t.theme.toDark}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      <SunIcon
        className={cn(
          "size-4 text-muted-foreground transition-all duration-500 ease-out transform-gpu",
          iconClassName,
          isDark
            ? "rotate-0 scale-100 opacity-100"
            : "-rotate-90 scale-0 opacity-0 absolute",
        )}
      />
      <MoonIcon
        className={cn(
          "size-4 text-muted-foreground transition-all duration-500 ease-out transform-gpu",
          iconClassName,
          !isDark
            ? "rotate-0 scale-100 opacity-100"
            : "rotate-90 scale-0 opacity-0 absolute",
        )}
      />
    </Button>
  );
}
