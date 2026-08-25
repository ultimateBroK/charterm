"use client";

import { useEffect, useState, useMemo, Suspense } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowUpRightIcon,
  BotIcon,
  ChevronDownIcon,
  MenuIcon,
  SparklesIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { DualClock } from "@/components/desk/dual-clock";
import { ProductLogo } from "@/components/brand/product-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useI18n } from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

import {
  AppNav,
  DESK_NAV,
  HUB_SECTIONS,
  isNavActive,
  matchCurrentSection,
  getActiveSubTabId,
  type SubNavItem,
  type HubSection,
} from "./app-nav";
import { SettingsSheet } from "./settings-sheet";
import { ThemeToggle } from "./theme-toggle";
import { ZenTopbarPopover } from "@/components/wellness/zen-topbar-popover";

const MODEL_ID =
  process.env.NEXT_PUBLIC_DEEPSEEK_MODEL ?? "deepseek-v4-flash";

function usePageTitle(pathname: string) {
  const { t } = useI18n();
  const section = matchCurrentSection(pathname);
  if (section) {
    return t.nav[section.titleKey as keyof typeof t.nav] || section.titleVi;
  }
  if (pathname.startsWith("/chat")) return t.nav.chat;
  if (pathname.startsWith("/zen")) return t.nav.zen;
  const hit = DESK_NAV.find(
    (n) => n.href === pathname || (n.href !== "/" && pathname.startsWith(n.href))
  );
  return hit ? t.nav[hit.key] || t.nav.desk : t.nav.desk;
}

export type DeskTopbarProps = {
  settings: LabSettings;
  onSettingsChange: (next: LabSettings) => void;
  /** Extra trailing content (e.g. chat thread title) */
  trailing?: React.ReactNode;
  className?: string;
};

function DeskTopbarInner({
  settings,
  onSettingsChange,
  trailing,
  className,
}: DeskTopbarProps) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const searchTab = searchParams ? searchParams.get("tab") : null;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  const currentSection = useMemo(() => matchCurrentSection(pathname), [pathname]);
  const activeSubTabId = useMemo(
    () => (currentSection ? getActiveSubTabId(pathname, searchTab, currentSection) : null),
    [currentSection, pathname, searchTab]
  );
  const title = usePageTitle(pathname);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <TooltipProvider delayDuration={150}>
      <header
        className={cn(
          "glass-surface flex h-11 shrink-0 items-center justify-between gap-2 rounded-xl px-2 shadow-xs md:px-3 min-w-0 overflow-hidden",
          "pt-[env(safe-area-inset-top,0px)]",
          className
        )}
      >
        {/* Left / Middle: Logo, Icon-Only Synchronized Dock & Breadcrumbs */}
        <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
          {/* Mobile Navigation Drawer Trigger */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 rounded-lg shrink-0 md:hidden text-muted-foreground hover:text-foreground transition-colors"
                aria-label={t.common.openMenu}
              >
                <MenuIcon className="size-4" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="glass-elevated flex w-76 sm:w-80 flex-col p-0 max-md:border-none max-md:rounded-3xl"
            >
              <SheetHeader className="border-b glass-hairline px-4 py-3">
                <SheetTitle className="sr-only">{t.common.navigation}</SheetTitle>
                <ProductLogo markClassName="size-7" />
              </SheetHeader>
              <div className="flex-1 overflow-y-auto p-3">
                <AppNav onNavigate={() => setMobileOpen(false)} />
              </div>
            </SheetContent>
          </Sheet>

          {/* Brand Logo with Link to Home */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                href="/"
                className="shrink-0 flex items-center gap-1.5 transition-transform hover:scale-105 active:scale-95"
                title="Chart Lab"
              >
                <ProductLogo
                  markClassName="size-7"
                  showName={false}
                />
              </Link>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6} className="text-[11px] font-medium py-1 px-2">
              Chart Lab — Trang Chủ
            </TooltipContent>
          </Tooltip>

          {/* Hairline Divider */}
          <div className="h-4 w-px bg-border/40 shrink-0 hidden md:block" />

          {/* Desktop Synchronized Icon-Only Dock with Glass Dropdowns */}
          <nav aria-label="Primary Hubs" className="hidden md:flex items-center gap-0.5 shrink-0 select-none">
            {DESK_NAV.map((item) => {
              const active = isNavActive(pathname, item);
              const Icon = item.icon;
              const label = t.nav[item.key] || item.key;
              const matchingHub = HUB_SECTIONS.find((h) => h.key === item.hubKey);
              const hasSubTabs = matchingHub && matchingHub.subTabs.length > 0;

              // Standalone Direct Link (e.g. Chat AI Copilot)
              if (!hasSubTabs) {
                return (
                  <Tooltip key={item.href}>
                    <TooltipTrigger asChild>
                      <Link
                        href={item.href}
                        aria-label={label}
                        className={cn(
                          "group relative flex size-8 items-center justify-center rounded-lg transition-all shrink-0",
                          "touch-manipulation outline-hidden cursor-pointer",
                          active
                            ? "bg-primary/15 text-primary font-semibold shadow-2xs border border-primary/25 dark:bg-primary/20 dark:border-primary/30"
                            : "text-muted-foreground/80 hover:text-foreground hover:bg-accent/60 border border-transparent active:scale-95"
                        )}
                      >
                        <Icon
                          className={cn(
                            "size-4 shrink-0 transition-transform group-hover:scale-105",
                            active ? "text-primary" : "text-muted-foreground/80 group-hover:text-foreground"
                          )}
                        />
                        {item.badge && (
                          <span
                            className={cn(
                              "absolute -top-0.5 -right-0.5 size-2 rounded-full",
                              item.badgeType === "live"
                                ? "bg-emerald-500 ring-2 ring-background animate-pulse"
                                : "bg-cyan-500 ring-2 ring-background"
                            )}
                          />
                        )}
                        {active && (
                          <span className="absolute bottom-0.5 size-1 rounded-full bg-primary" />
                        )}
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" sideOffset={6} className="text-[11px] font-medium py-1 px-2">
                      {label} {item.badge && `(${item.badge})`}
                    </TooltipContent>
                  </Tooltip>
                );
              }

              // Hubs with Sub-tabs (Synchronized Glass Dropdown)
              return (
                <DropdownMenu key={item.href}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={label}
                          className={cn(
                            "group relative flex size-8 items-center justify-center rounded-lg transition-all shrink-0 cursor-pointer select-none",
                            "touch-manipulation outline-hidden",
                            active
                              ? "bg-primary/15 text-primary font-semibold shadow-2xs border border-primary/25 dark:bg-primary/20 dark:border-primary/30"
                              : "text-muted-foreground/80 hover:text-foreground hover:bg-accent/60 border border-transparent active:scale-95"
                          )}
                        >
                          <Icon
                            className={cn(
                              "size-4 shrink-0 transition-transform group-hover:scale-105",
                              active ? "text-primary" : "text-muted-foreground/80 group-hover:text-foreground"
                            )}
                          />
                          {item.badge && (
                            <span
                              className={cn(
                                "absolute -top-0.5 -right-0.5 size-2 rounded-full",
                                item.badgeType === "live"
                                  ? "bg-emerald-500 ring-2 ring-background animate-pulse"
                                  : "bg-cyan-500 ring-2 ring-background"
                              )}
                            />
                          )}
                          {active && (
                            <span className="absolute bottom-0.5 size-1 rounded-full bg-primary" />
                          )}
                        </button>
                      </DropdownMenuTrigger>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" sideOffset={6} className="text-[11px] font-medium py-1 px-2">
                      {label}
                    </TooltipContent>
                  </Tooltip>

                  {/* Synchronized Glass Dropdown Frame */}
                  <DropdownMenuContent
                    align="start"
                    sideOffset={8}
                    className="w-80 sm:w-92 rounded-2xl glass-elevated border-border/40 text-foreground p-2 shadow-2xl space-y-1"
                  >
                    {/* Synchronized Header Card */}
                    <div className="relative overflow-hidden rounded-xl p-3 glass-chip border-border/30 mb-1">
                      <div className="flex items-center gap-3">
                        <div className="size-9 rounded-lg bg-primary/15 border border-primary/25 flex items-center justify-center text-primary shrink-0 shadow-2xs">
                          <Icon className="size-4.5" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold tracking-tight text-foreground">
                              {isVi ? matchingHub.titleVi : matchingHub.titleEn}
                            </span>
                            {item.badge && (
                              <span
                                className={cn(
                                  "text-[8.5px] font-mono font-bold px-1.5 py-0.2 rounded border uppercase tracking-wider",
                                  item.badgeType === "live"
                                    ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30 animate-pulse"
                                    : "bg-cyan-500/15 text-cyan-500 border-cyan-500/30"
                                )}
                              >
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <span className="text-[10.5px] text-muted-foreground leading-tight mt-0.5 line-clamp-1">
                            {isVi ? matchingHub.taglineVi : matchingHub.taglineEn}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Sub-item Cards */}
                    <DropdownMenuGroup className="flex flex-col gap-0.5">
                      {matchingHub.subTabs.map((st) => {
                        const subActive =
                          st.matchPaths.some(
                            (p) => p !== "/" && (pathname === p || pathname.startsWith(`${p}/`))
                          ) || (pathname === "/" && st.id === "analyze");
                        const SubIcon = st.icon;
                        const subLabel = isVi ? st.labelVi : st.labelEn;
                        const subDesc = isVi ? st.descVi : st.descEn;

                        return (
                          <DropdownMenuItem key={st.id} asChild>
                            <Link
                              href={st.href}
                              className={cn(
                                "group/item relative flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-xs transition-all cursor-pointer select-none",
                                subActive
                                  ? "bg-primary/15 border border-primary/25 text-primary shadow-2xs"
                                  : "hover:bg-accent/50 text-foreground/90 border border-transparent"
                              )}
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div
                                  className={cn(
                                    "size-7 rounded-md flex items-center justify-center shrink-0 transition-colors border",
                                    subActive
                                      ? "bg-primary/20 border-primary/30 text-primary"
                                      : "bg-muted/40 border-border/30 text-muted-foreground group-hover/item:text-primary group-hover/item:bg-primary/10 group-hover/item:border-primary/20"
                                  )}
                                >
                                  <SubIcon className="size-3.5 shrink-0" />
                                </div>
                                <div className="flex flex-col min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className={cn("font-semibold text-[12px] truncate", subActive && "text-primary")}>
                                      {subLabel}
                                    </span>
                                    {st.badge && (
                                      <span
                                        className={cn(
                                          "text-[8px] font-mono font-bold px-1 py-0.2 rounded border uppercase tracking-wider",
                                          st.badgeType === "live"
                                            ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30 animate-pulse"
                                            : "bg-cyan-500/15 text-cyan-500 border-cyan-500/30"
                                        )}
                                      >
                                        {st.badge}
                                      </span>
                                    )}
                                  </div>
                                  {subDesc && (
                                    <span className="text-[10px] text-muted-foreground/80 truncate leading-tight mt-0.5">
                                      {subDesc}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="shrink-0 text-muted-foreground/30 group-hover/item:text-primary transition-colors pr-0.5">
                                <ArrowUpRightIcon className="size-3.5 opacity-0 group-hover/item:opacity-100 transition-opacity" />
                              </div>
                            </Link>
                          </DropdownMenuItem>
                        );
                      })}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            })}
          </nav>

          {/* Dynamic Trailing / Breadcrumb or Chat Portal Target */}
          {trailing ? (
            <>
              <span className="text-muted-foreground/30 font-mono text-xs shrink-0 select-none hidden sm:inline">
                /
              </span>
              <div className="flex items-center gap-1.5 min-w-0 truncate">
                {trailing}
              </div>
            </>
          ) : (
            <div id="chat-topbar-target" className="contents" />
          )}
        </div>

        {/* Right side: Live Market Clock, Status Badges & Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* ReUI Glass Market Clock Container */}
          <div className="hidden xl:inline-flex items-center rounded-lg glass-chip px-2 py-0.5 shadow-2xs">
            <DualClock variant="topbar" live />
          </div>

          {/* System Status Badge - Model Only */}
          <div className="hidden 2xl:flex items-center gap-1">
            <Badge
              variant="outline"
              className="font-mono text-[9.5px] glass-chip border-transparent text-muted-foreground/80 px-1.5 py-0.5"
            >
              <SparklesIcon className="size-2.5 text-amber-400 mr-0.5" />
              {settings.modelId || MODEL_ID}
            </Badge>
          </div>

          {/* Action Controls */}
          <div className="flex items-center gap-0.5 sm:gap-1">
            {/* Zen Soundscape Quick Popover */}
            <ZenTopbarPopover />

            <ThemeToggle />

            <SettingsSheet
              settings={settings}
              onChange={onSettingsChange}
              modelId={MODEL_ID}
            />
          </div>
        </div>
      </header>
    </TooltipProvider>
  );
}

export function DeskTopbar(props: DeskTopbarProps) {
  return (
    <Suspense
      fallback={
        <header className="glass-surface flex h-11 shrink-0 items-center justify-between gap-2 rounded-xl px-2 shadow-xs md:px-3 min-w-0 overflow-hidden" />
      }
    >
      <DeskTopbarInner {...props} />
    </Suspense>
  );
}

export { MODEL_ID, HUB_SECTIONS };
export type { SubNavItem, HubSection };
