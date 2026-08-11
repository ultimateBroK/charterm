"use client";

import { useEffect, useState } from "react";
import {
  MenuIcon,
  PanelLeftIcon,
  BrainIcon,
  ActivityIcon,
  SparklesIcon,
  Flower2Icon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { DualClock } from "@/components/desk/dual-clock";
import { ProductLogo } from "@/components/brand/product-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { dataSourceLabel } from "@/lib/forex/data-source";
import { useI18n } from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

import { AppNav, DESK_NAV } from "./app-nav";
import { SettingsSheet } from "./settings-sheet";
import { ThemeToggle } from "./theme-toggle";

const MODEL_ID =
  process.env.NEXT_PUBLIC_DEEPSEEK_MODEL ?? "deepseek-v4-flash";

function usePageTitle(pathname: string) {
  const { t } = useI18n();
  const hit = DESK_NAV.find(
    (n) =>
      n.href === pathname ||
      (n.href !== "/" && pathname.startsWith(n.href)),
  );
  return hit ? t.nav[hit.key] : t.nav.desk;
}

type DeskTopbarProps = {
  navCollapsed: boolean;
  onToggleNav: () => void;
  settings: LabSettings;
  onSettingsChange: (next: LabSettings) => void;
  /** Extra trailing content (e.g. chat thread title) */
  trailing?: React.ReactNode;
  className?: string;
};

export function DeskTopbar({
  navCollapsed,
  onToggleNav,
  settings,
  onSettingsChange,
  trailing,
  className,
}: DeskTopbarProps) {
  const pathname = usePathname() || "/";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { t } = useI18n();
  const title = usePageTitle(pathname);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <header
      className={cn(
        "glass-surface flex h-11 shrink-0 items-center justify-between gap-2.5 rounded-xl border border-border/40 px-2.5 shadow-xs md:px-4 min-w-0 overflow-hidden",
        "pt-[env(safe-area-inset-top,0px)]",
        className,
      )}
    >
      {/* Left side: Mobile Sidebar Nav Trigger, Brand Mark, Desktop Sidebar Toggle & Breadcrumb Title */}
      <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
        {/* Mobile Navigation Sidebar Trigger */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 shrink-0 md:hidden text-muted-foreground hover:text-foreground transition-colors"
              aria-label={t.common.openMenu}
            >
              <PanelLeftIcon className="size-4" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="glass-elevated flex w-72 flex-col p-0 max-md:border-none max-md:rounded-3xl"
          >
            <SheetHeader className="border-b glass-hairline px-4 py-3">
              <SheetTitle className="sr-only">{t.common.navigation}</SheetTitle>
              <ProductLogo />
            </SheetHeader>
            <div className="flex-1 overflow-y-auto p-3">
              <AppNav onNavigate={() => setMobileOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>

        {/* Mobile brand mark — desktop shows it in the sidebar */}
        <ProductLogo
          markClassName="size-7"
          className="shrink-0 md:hidden"
          showName={false}
        />

        {/* Desktop Sidebar Toggle */}
        <Button
          variant="ghost"
          size="icon"
          className="hidden size-8 shrink-0 md:flex text-muted-foreground hover:text-foreground transition-colors"
          onClick={onToggleNav}
          aria-label={
            navCollapsed ? t.common.expandNav : t.common.collapseNav
          }
        >
          <PanelLeftIcon
            className={cn(
              "size-4",
              mounted && "transition-transform duration-300 ease-in-out",
              navCollapsed && "rotate-180 text-primary",
            )}
          />
        </Button>

        {/* Breadcrumb Section */}
        <div className="flex items-center gap-1.5 min-w-0 truncate">
          <span className="truncate text-xs font-bold tracking-tight text-foreground sm:text-sm shrink-0">
            {title}
          </span>

          {trailing ? (
            <>
              <span className="text-muted-foreground/40 font-mono text-xs shrink-0 select-none">/</span>
              <div className="flex items-center gap-1.5 min-w-0 truncate">
                {trailing}
              </div>
            </>
          ) : (
            <div id="chat-topbar-target" className="contents" />
          )}
        </div>
      </div>

      {/* Right side: ReUI Live Clock, Status Badges & Settings Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {/* ReUI Glass Market Clock Container */}
        <div className="hidden lg:inline-flex items-center rounded-lg border border-border/50 bg-card/60 px-2.5 py-1 shadow-2xs backdrop-blur-md">
          <DualClock variant="topbar" live />
        </div>

        {/* System Status Badge - Model Only */}
        <div className="hidden items-center gap-1.5 lg:flex">
          <Badge
            variant="outline"
            className="hidden font-mono text-[10px] lg:inline-flex border-border/60 bg-card/60 text-muted-foreground/80"
          >
            <SparklesIcon className="size-2.5 text-amber-400 mr-0.5" />
            {settings.modelId || MODEL_ID}
          </Badge>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1">
          {/* Zen Space Quick Access Button with Zen Breathing Aura */}
          <Link href="/zen" className="relative group shrink-0">
            {/* Breathing Aura Ring */}
            <span className="absolute -inset-0.5 rounded-xl bg-gradient-to-r from-emerald-500/40 via-teal-400/40 to-emerald-500/40 opacity-75 blur-xs group-hover:opacity-100 transition duration-300 animate-pulse" />
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "relative h-7 gap-1.5 px-2.5 rounded-lg text-xs font-bold transition-all duration-300 transform-gpu group-hover:scale-105",
                "bg-card/80 dark:bg-card/90 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 shadow-sm backdrop-blur-md",
                pathname.startsWith("/zen") && "bg-emerald-500/25 ring-2 ring-emerald-500/60 text-emerald-500"
              )}
              title="Mở Không gian Zen & Chạm cỏ (Netflix Experience)"
            >
              <Flower2Icon className="size-3.5 text-emerald-500 animate-spin-slow group-hover:rotate-180 transition-transform duration-700" />
              <span className="tracking-wide hidden xs:inline sm:inline">Zen</span>
              <span className="size-1.5 rounded-full bg-emerald-400 animate-ping" />
            </Button>
          </Link>

          <ThemeToggle />

          <SettingsSheet
            settings={settings}
            onChange={onSettingsChange}
            modelId={MODEL_ID}
          />
        </div>
      </div>
    </header>
  );
}

export { MODEL_ID };
