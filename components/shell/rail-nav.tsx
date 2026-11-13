"use client";

import { Link, useLocation } from "@tanstack/react-router";
import { motion } from "motion/react";
import { SPRING_SNAPPY } from "@/lib/motion";
import { Settings2Icon } from "lucide-react";
import { SHELL_HUBS } from "@/lib/shell/nav";
import { useMt5Connection } from "@/lib/mt5/use-mt5-connection";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type RailNavProps = {
  onOpenSettings?: () => void;
  className?: string;
};

export function RailNav({ className }: RailNavProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { pathname = "/" } = useLocation();
  return (
    <nav
      aria-label={isVi ? "Điều hướng chính" : "Primary navigation"}
      className={cn(
        "flex flex-col items-center w-11 pointer-fine:w-10 py-0.5 border-r border-border/60 bg-background shrink-0 select-none z-20",
        className
      )}
    >

      {/* 4 Main Hubs */}
      {SHELL_HUBS.map((hub) => {
        const Icon = hub.icon;
        const isActive =
          hub.href === "/"
            ? pathname === "/"
            : pathname.startsWith(hub.href);

        return (
          <Link
            key={hub.key}
            to={hub.href as any}
            aria-current={isActive ? "page" : undefined}
            title={isVi ? hub.labelVi : hub.labelEn}
            className={cn(
              "relative flex items-center justify-center w-full h-11 pointer-fine:h-9 text-muted-foreground transition-colors hover:text-foreground touch-manipulation focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
              isActive ? "text-primary" : "hover:bg-accent/30"
            )}
          >
            {isActive && (
              <motion.span
                layoutId="rail-nav-active-pill"
                aria-hidden="true"
                className="absolute left-0 inset-y-1.5 w-0.5 bg-primary"
                transition={SPRING_SNAPPY}
              />
            )}
            <Icon className="size-[18px] relative z-10" aria-hidden="true" />

          </Link>
        );
      })}
    </nav>
  );
}

export function MobileBottomNav({ onOpenSettings, className }: RailNavProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { pathname = "/" } = useLocation();
  const { isConnected } = useMt5Connection();

  return (
    <nav
      aria-label={isVi ? "Điều hướng di động" : "Mobile navigation"}
      data-shell-chrome="mobile-nav"
      className={cn(
        "md:hidden flex items-center justify-around w-full px-1 pb-[env(safe-area-inset-bottom,0px)] border-t border-border/60 bg-background shrink-0 select-none z-20",
        className
      )}
    >
      {SHELL_HUBS.map((hub) => {
        const Icon = hub.icon;
        const isActive =
          hub.href === "/"
            ? pathname === "/"
            : pathname.startsWith(hub.href);

        return (
          <Link
            key={hub.key}
            to={hub.href as any}
            aria-current={isActive ? "page" : undefined}
            title={isVi ? hub.labelVi : hub.labelEn}
            className={cn(
              "relative flex flex-col items-center justify-center flex-1 min-w-11 h-11 touch-manipulation text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring rounded-sm",
              isActive ? "text-primary font-bold" : ""
            )}
          >
            {isActive && (
              <motion.span
                layoutId="mobile-nav-active-pill"
                aria-hidden="true"
                className="absolute top-0 inset-x-3 h-0.5 bg-primary"
                transition={SPRING_SNAPPY}
              />
            )}
            <Icon className="w-4 h-4 relative z-10" aria-hidden="true" />
            <span data-mobile-nav-label="true" className="max-w-full truncate px-0.5 text-[10px] tracking-tight mt-0.5 leading-none relative z-10">
              {isVi ? hub.labelVi : hub.labelEn}
            </span>
          </Link>
        );
      })}

      {/* Settings Action Button */}
      <button
        type="button"
        onClick={onOpenSettings}
        title={isVi ? "Cài đặt hệ thống" : "System Settings"}
        aria-label={isVi ? "Cài đặt hệ thống" : "System Settings"}
        className="relative flex flex-col items-center justify-center flex-1 min-w-11 h-11 touch-manipulation text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring rounded-sm"
      >
        <div className="relative">
          <Settings2Icon className="w-4 h-4" aria-hidden="true" />
          <span
            aria-hidden="true"
            className={cn(
              "absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full",
              isConnected ? "bg-bull" : "bg-bear"
            )}
          />
        </div>
        <span data-mobile-nav-label="true" className="text-[10px] tracking-tight mt-0.5 leading-none">
          {isVi ? "Cài đặt" : "Settings"}
        </span>
      </button>
    </nav>
  );
}
