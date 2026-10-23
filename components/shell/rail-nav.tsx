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
      className={cn(
        "glass-surface backdrop-blur-md flex flex-col items-center gap-1 w-11 sm:w-12 py-1.5 rounded-lg shrink-0 select-none z-20",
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
            title={isVi ? hub.labelVi : hub.labelEn}
            className={cn(
              "relative flex flex-col items-center justify-center w-9 sm:w-10 h-8.5 sm:h-9 rounded-md text-muted-foreground transition-colors hover:text-foreground",
              isActive ? "text-primary font-semibold" : "hover:bg-accent/40"
            )}
          >
            {isActive && (
              <motion.span
                layoutId="rail-nav-active-pill"
                className="absolute inset-0 rounded-md bg-primary/15 border border-primary/30 shadow-xs -z-0"
                transition={SPRING_SNAPPY}
              />
            )}
            <Icon className="w-4 h-4 sm:w-4.5 sm:h-4.5 relative z-10" />
            <span className="text-[8.5px] sm:text-[9px] font-medium tracking-tight mt-0.5 leading-none relative z-10">
              {isVi ? hub.labelVi : hub.labelEn}
            </span>

            {/* Hub Badge if available */}
            {hub.badge && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-primary z-20" />
            )}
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
      className={cn(
        "glass-surface backdrop-blur-md md:hidden flex items-center justify-around h-10.5 w-full px-1 rounded-lg shrink-0 select-none z-20 shadow-[var(--glass-shadow)]",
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
            title={isVi ? hub.labelVi : hub.labelEn}
            className={cn(
              "relative flex flex-col items-center justify-center flex-1 h-9 rounded-md text-muted-foreground transition-colors hover:text-foreground",
              isActive ? "text-primary font-bold" : ""
            )}
          >
            {isActive && (
              <motion.span
                layoutId="mobile-nav-active-pill"
                className="absolute inset-0 rounded-md bg-primary/15 border border-primary/30 shadow-xs -z-0"
                transition={SPRING_SNAPPY}
              />
            )}
            <Icon className="w-4 h-4 relative z-10" />
            <span className="text-[10px] tracking-tight mt-0.5 leading-none relative z-10">
              {isVi ? hub.labelVi : hub.labelEn}
            </span>
            {hub.badge && (
              <span className="absolute top-1.5 right-1/4 w-1.5 h-1.5 rounded-full bg-primary z-20" />
            )}
          </Link>
        );
      })}

      {/* Settings Action Button */}
      <button
        type="button"
        onClick={onOpenSettings}
        title={isVi ? "Cài đặt hệ thống" : "System Settings"}
        className="relative flex flex-col items-center justify-center flex-1 h-9 rounded-md text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
      >
        <div className="relative">
          <Settings2Icon className="w-4 h-4" />
          <span
            className={cn(
              "absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full",
              isConnected ? "bg-bull" : "bg-bear"
            )}
          />
        </div>
        <span className="text-[10px] tracking-tight mt-0.5 leading-none">
          {isVi ? "Cài đặt" : "Settings"}
        </span>
      </button>
    </nav>
  );
}
