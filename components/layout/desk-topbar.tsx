"use client";

import { useState } from "react";
import {
  MenuIcon,
  PanelLeftIcon,
  SparklesIcon,
  ChevronDownIcon,
  BarChart2Icon,
  HistoryIcon,
  BookmarkIcon,
  ClockIcon,
  CalendarIcon,
  CpuIcon,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuHeader,
} from "@/components/reui/dropdown-menu";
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
  const { t } = useI18n();
  const title = usePageTitle(pathname);

  return (
    <header
      className={cn(
        "flex h-12 shrink-0 items-center gap-1.5 border-b glass-nav glass-hairline px-2.5 sm:gap-2 md:px-4",
        "pt-[env(safe-area-inset-top,0px)]",
        className,
      )}
    >
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-9 shrink-0 md:hidden desk-touch-target"
            aria-label={t.common.openMenu}
          >
            <MenuIcon className="size-4" />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          className="glass-elevated flex w-72 flex-col p-0"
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

      <Button
        variant="ghost"
        size="icon"
        className="hidden size-8 md:flex"
        onClick={onToggleNav}
        aria-label={
          navCollapsed ? t.common.expandNav : t.common.collapseNav
        }
      >
        <PanelLeftIcon className="size-4" />
      </Button>

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-xs font-semibold tracking-tight sm:text-sm">
          {title}
        </h1>
      </div>

      {trailing}

      <DualClock variant="topbar" live />

      {settings.thinking ? (
        <Badge
          variant="secondary"
          className="hidden text-[10px] sm:inline-flex"
        >
          {t.settings.thinkingBadge}
        </Badge>
      ) : null}

      <Badge
        variant="outline"
        className="hidden text-[10px] md:inline-flex"
        title={t.settings.dataSourceHint}
      >
        {dataSourceLabel(settings.dataSource)}
      </Badge>

      <Badge
        variant="outline"
        className="hidden font-mono text-[10px] xl:inline-flex"
      >
        {MODEL_ID}
      </Badge>

      <ThemeToggle />

      {/* REUI QUICK ACTIONS & DESK DROPDOWN MENU */}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 px-2 text-xs font-medium border-border/80 bg-background/80 hover:bg-accent"
            >
              <SparklesIcon className="size-3.5 text-primary" />
              <span className="hidden sm:inline">Desk Actions</span>
              <ChevronDownIcon className="size-3 opacity-60" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuHeader
            title="Antigravity Desk"
            subtitle={`${dataSourceLabel(settings.dataSource)} • ${MODEL_ID}`}
            badge={<Badge variant="secondary" className="text-[9px] font-mono uppercase">Live</Badge>}
          />
          <DropdownMenuGroup>
            <DropdownMenuLabel>Fast Navigation</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => window.location.href = "/analyze"}>
              <BarChart2Icon className="mr-2 size-4 text-primary" />
              Market Analysis
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => window.location.href = "/backtest"}>
              <HistoryIcon className="mr-2 size-4 text-bull" />
              Trade Backtester
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => window.location.href = "/watchlist"}>
              <BookmarkIcon className="mr-2 size-4 text-amber-500" />
              Symbol Watchlist
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => window.location.href = "/sessions"}>
              <ClockIcon className="mr-2 size-4 text-sky-400" />
              Trading Sessions
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => window.location.href = "/calendar"}>
              <CalendarIcon className="mr-2 size-4 text-violet-400" />
              Economic Calendar
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>Quick Toggle</DropdownMenuLabel>
            <DropdownMenuCheckboxItem
              checked={settings.thinking}
              onCheckedChange={(checked) =>
                onSettingsChange({ ...settings, thinking: checked })
              }
            >
              <CpuIcon className="mr-2 size-4" />
              Thinking Mode
            </DropdownMenuCheckboxItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>Data Feed</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={settings.dataSource}
              onValueChange={(val) =>
                onSettingsChange({ ...settings, dataSource: val as any })
              }
            >
              <DropdownMenuRadioItem value="dukascopy">
                Dukascopy Forex Tick Data
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="gate">
                Gate.io Spot Feed
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <SettingsSheet
        settings={settings}
        onChange={onSettingsChange}
        modelId={MODEL_ID}
      />
    </header>
  );
}

export { MODEL_ID };
