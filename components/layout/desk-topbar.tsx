"use client";

import { useEffect, useState } from "react";
import {
  MenuIcon,
  PanelLeftIcon,
  BrainIcon,
  ActivityIcon,
  SparklesIcon,
} from "lucide-react";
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
        "glass-surface flex h-11 shrink-0 items-center justify-between gap-3 rounded-xl border border-border/20 px-3 shadow-xs md:px-4",
        "pt-[env(safe-area-inset-top,0px)]",
        className,
      )}
    >
      {/* Left side: Mobile Sidebar Nav Trigger, Brand Mark, Desktop Sidebar Toggle & Breadcrumb Title */}
      <div className="flex items-center gap-2 min-w-0">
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
        />

        {/* Desktop Sidebar Toggle */}
        <Button
          variant="ghost"
          size="icon"
          className="hidden size-8 md:flex text-muted-foreground hover:text-foreground transition-colors"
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
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate text-xs font-bold tracking-tight text-foreground sm:text-sm">
            {title}
          </span>

          {trailing ? (
            <>
              <span className="text-muted-foreground/40 font-mono text-xs shrink-0">/</span>
              <div className="flex items-center gap-1.5 min-w-0">
                {trailing}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Right side: ReUI Live Clock, Status Badges & Settings Controls */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* ReUI Glass Market Clock Container */}
        <div className="hidden sm:inline-flex items-center rounded-lg border border-border/50 bg-card/60 px-2.5 py-1 shadow-2xs backdrop-blur-md">
          <DualClock variant="topbar" live />
        </div>

        {/* System Status Badges */}
        <div className="hidden items-center gap-1.5 md:flex">

          {settings.thinking ? (
            <Badge
              variant="secondary"
              className="gap-1 text-[10px] font-medium bg-primary/10 text-primary border border-primary/20"
            >
              <BrainIcon className="size-3 text-primary animate-pulse" />
              <span>{t.settings.thinkingBadge}</span>
            </Badge>
          ) : null}

          <Badge
            variant="outline"
            className="hidden lg:inline-flex gap-1 text-[10px] font-medium border-border/60 bg-card/60 text-muted-foreground"
            title={t.settings.dataSourceHint}
          >
            <ActivityIcon className="size-3 text-emerald-400" />
            <span>{dataSourceLabel(settings.dataSource)}</span>
          </Badge>

          <Badge
            variant="outline"
            className="hidden font-mono text-[10px] xl:inline-flex border-border/60 bg-card/60 text-muted-foreground/80"
          >
            <SparklesIcon className="size-2.5 text-amber-400 mr-0.5" />
            {settings.modelId || MODEL_ID}
          </Badge>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1 border-l border-border/40 pl-2">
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
