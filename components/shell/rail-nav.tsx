"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings2Icon } from "lucide-react";
import { SHELL_HUBS } from "@/lib/shell/nav";
import { ProductLogo } from "@/components/brand/product-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useMt5Connection } from "@/lib/mt5/use-mt5-connection";
import { cn } from "@/lib/utils";

type RailNavProps = {
  onOpenSettings?: () => void;
  className?: string;
};

export function RailNav({ onOpenSettings, className }: RailNavProps) {
  const pathname = usePathname() || "/";
  const { isConnected } = useMt5Connection();

  return (
    <nav
      className={cn(
        "flex flex-col items-center gap-1.5 w-14 py-2.5 rounded-xl border border-border/80 bg-card/95 shrink-0 select-none z-20",
        className
      )}
    >
      {/* Top App Logo Mark */}
      <Link
        href="/"
        title="Chart Lab"
        className="flex items-center justify-center w-10 h-10 mb-0.5 rounded-lg hover:bg-muted/60 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
      >
        <ProductLogo markClassName="size-7" iconOnly />
      </Link>

      <span className="w-6 h-px bg-white/10 mb-0.5" />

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
            href={hub.href}
            title={`${hub.labelVi} (${hub.labelEn})`}
            className={cn(
              "relative flex flex-col items-center justify-center w-10 h-10 rounded-lg text-muted-foreground transition-all duration-200 hover:text-foreground hover:bg-white/[0.06]",
              isActive &&
                "text-primary bg-primary/10 border border-primary/30 shadow-[0_0_12px_rgba(234,179,8,0.15)]"
            )}
          >
            <Icon className="w-5 h-5" />
            <span className="text-[8px] font-medium tracking-tight mt-0.5 leading-none">
              {hub.labelVi}
            </span>

            {/* Hub Badge if available */}
            {hub.badge && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-primary" />
            )}
          </Link>
        );
      })}

      {/* Bottom Actions: Theme, Settings & MT5 dot */}
      <div className="mt-auto flex flex-col items-center gap-1.5 pt-2 border-t border-border/60 w-full">
        <ThemeToggle />

        <button
          type="button"
          onClick={onOpenSettings}
          title="Cài đặt hệ thống"
          className="flex items-center justify-center w-9 h-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
        >
          <Settings2Icon className="w-4 h-4" />
        </button>

        {/* Connection dot */}
        <div
          title={isConnected ? "MT5 Đang kết nối" : "MT5 Chưa kết nối"}
          className={cn(
            "w-2 h-2 rounded-full transition-colors",
            isConnected
              ? "bg-bull shadow-[0_0_6px_rgba(34,197,94,0.6)]"
              : "bg-bear shadow-[0_0_6px_rgba(239,68,68,0.6)]"
          )}
        />
      </div>
    </nav>
  );
}

export function MobileBottomNav({ onOpenSettings, className }: RailNavProps) {
  const pathname = usePathname() || "/";
  const { isConnected } = useMt5Connection();

  return (
    <nav
      className={cn(
        "md:hidden flex items-center justify-around h-12 w-full px-1.5 rounded-xl border border-border/80 bg-card/95 shrink-0 select-none z-20 shadow-md",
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
            href={hub.href}
            title={`${hub.labelVi} (${hub.labelEn})`}
            className={cn(
              "relative flex flex-col items-center justify-center flex-1 h-10 rounded-lg text-muted-foreground transition-all duration-200 hover:text-foreground",
              isActive && "text-primary font-bold bg-primary/10"
            )}
          >
            <Icon className="w-4 h-4" />
            <span className="text-[9px] tracking-tight mt-0.5 leading-none">
              {hub.labelVi}
            </span>
            {hub.badge && (
              <span className="absolute top-1.5 right-1/4 w-1.5 h-1.5 rounded-full bg-primary" />
            )}
          </Link>
        );
      })}

      {/* Settings Action Button */}
      <button
        type="button"
        onClick={onOpenSettings}
        title="Cài đặt hệ thống"
        className="relative flex flex-col items-center justify-center flex-1 h-10 rounded-lg text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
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
        <span className="text-[9px] tracking-tight mt-0.5 leading-none">
          Cài đặt
        </span>
      </button>
    </nav>
  );
}
