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
        "flex flex-col items-center w-10 py-0.5 border-r border-border/60 bg-background shrink-0 select-none z-20",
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
              "relative flex items-center justify-center w-10 h-9 text-muted-foreground transition-colors hover:text-foreground",
              isActive ? "text-primary" : "hover:bg-accent/30"
            )}
          >
            {isActive && (
              <motion.span
                layoutId="rail-nav-active-pill"
                className="absolute left-0 inset-y-1.5 w-0.5 bg-primary"
                transition={SPRING_SNAPPY}
              />
            )}
            <Icon className="size-[18px] relative z-10" />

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
            title={isVi ? hub.labelVi : hub.labelEn}
            className={cn(
              "relative flex flex-col items-center justify-center flex-1 h-11 touch-manipulation text-muted-foreground transition-colors hover:text-foreground",
              isActive ? "text-primary font-bold" : ""
            )}
          >
            {isActive && (
              <motion.span
                layoutId="mobile-nav-active-pill"
                className="absolute top-0 inset-x-3 h-0.5 bg-primary"
                transition={SPRING_SNAPPY}
              />
            )}
            <Icon className="w-4 h-4 relative z-10" />
            <span className="max-w-full truncate px-0.5 text-[10px] tracking-tight mt-0.5 leading-none relative z-10">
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
        className="relative flex flex-col items-center justify-center flex-1 h-11 touch-manipulation text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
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
