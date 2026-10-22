"use client";

import { useEffect, useState, useMemo, Suspense } from "react";
import type { LucideIcon } from "lucide-react";
import {
  MenuIcon,
  SparklesIcon,
  Settings2Icon,
} from "lucide-react";
import { Link, useLocation } from "@tanstack/react-router";

import { DualClock } from "@/components/desk/dual-clock";
import { ProductLogo } from "@/components/brand/product-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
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
import { ChatDrawer } from "./chat-drawer";

const MODEL_ID =
  process.env.NEXT_PUBLIC_DEEPSEEK_MODEL ?? "deepseek-flash";

function usePageTitle(pathname: string) {
  const { t } = useI18n();
  const section = matchCurrentSection(pathname);
  if (section) {
    return t.nav[section.titleKey as keyof typeof t.nav] || section.titleVi;
  }
  if (pathname.startsWith("/chat")) return t.nav.chat;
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
  const location = useLocation();
  const pathname = location.pathname || "/";
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);
  const searchTab = searchParams.get("tab");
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
          "glass-surface flex h-10 shrink-0 items-center justify-between gap-1.5 sm:gap-2 rounded-lg px-2 shadow-xs sm:px-3 min-w-0 overflow-hidden",
          "pt-[env(safe-area-inset-top,0px)]",
          className
        )}
      >
        {/* Left / Middle: Logo, Segmented Dock & Navigation */}
        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
          {/* Mobile Navigation Drawer Trigger */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7.5 rounded-md shrink-0 md:hidden text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                aria-label={t.common.openMenu}
              >
                <MenuIcon className="size-3.5" />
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
                to="/"
                className="shrink-0 flex items-center gap-2 transition-transform hover:scale-102 active:scale-98 group"
                title="Chart Lab"
              >
                <ProductLogo
                  markClassName="size-7"
                  showName={false}
                />
                <span className="font-bold text-[13px] tracking-tight text-foreground hidden sm:inline group-hover:text-primary transition-colors">
                  Chart Lab
                </span>
              </Link>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6} className="text-xs font-medium py-1 px-2">
              Chart Lab — {isVi ? "Trang Chủ" : "Home"}
            </TooltipContent>
          </Tooltip>

          {/* Hairline Divider */}
          <div className="h-4 w-px bg-border/40 shrink-0 hidden md:block" />

          {/* Desktop Segmented Precision Dock with Hover Dropdowns */}
          <nav aria-label="Primary Hubs" className="hidden md:flex items-center gap-0.5 shrink-0 select-none bg-background/50 border border-border/40 p-0.5 rounded-md">
            {DESK_NAV.map((item) => {
              const active = isNavActive(pathname, item);
              const Icon = item.icon;
              const label = t.nav[item.key] || item.key;
              const matchingHub = HUB_SECTIONS.find((h) => h.key === item.hubKey);
              const hasSubTabs = matchingHub && matchingHub.subTabs.length > 0;

              // Fallback if no matching hub found
              if (!matchingHub || !hasSubTabs) {
                return (
                  <Link
                    key={item.href}
                    to={item.href as any}
                    aria-label={label}
                    title={label}
                    className={cn(
                      "relative flex items-center justify-center size-7.5 rounded-md transition-colors shrink-0 cursor-pointer select-none",
                      "touch-manipulation outline-hidden",
                      active
                        ? "bg-primary/15 text-primary ring-1 ring-inset ring-primary/35"
                        : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-3.5 shrink-0",
                        active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                      )}
                    />
                    {item.badge && (
                      <span
                        className={cn(
                          "absolute top-1 right-1 size-1.5 rounded-full ring-2 ring-background",
                          item.badgeType === "live"
                            ? "bg-bull ring-bull/30 animate-pulse"
                            : "bg-primary ring-primary/30"
                        )}
                      />
                    )}
                  </Link>
                );
              }

              // Hubs with Sub-tabs (Synchronized Glass Hover Dropdown)
              return (
                <HoverCard key={item.href} openDelay={80} closeDelay={150}>
                  <HoverCardTrigger asChild>
                    <Link
                      to={item.href as any}
                      aria-label={label}
                      title={label}
                      className={cn(
                        "relative flex items-center justify-center size-7.5 rounded-md transition-colors shrink-0 cursor-pointer select-none",
                        "touch-manipulation outline-hidden",
                        active
                          ? "bg-primary/15 text-primary ring-1 ring-inset ring-primary/35"
                          : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-3.5 shrink-0",
                          active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                        )}
                      />
                      {item.badge && (
                        <span
                          className={cn(
                            "absolute top-1 right-1 size-1.5 rounded-full ring-2 ring-background",
                            item.badgeType === "live"
                              ? "bg-bull ring-bull/30 animate-pulse"
                              : "bg-primary ring-primary/30"
                          )}
                        />
                      )}
                    </Link>
                  </HoverCardTrigger>

                  {/* Simplified Clean Glass Dropdown */}
                  <HoverCardContent
                    align="start"
                    sideOffset={6}
                    className="w-44 sm:w-48 rounded-xl glass-elevated border-border/40 text-foreground p-1 shadow-[var(--glass-shadow-elevated)] z-50 pointer-events-auto"
                  >
                    {/* Clean Minimalist Header Title */}
                    <div className="px-2.5 py-1.5 border-b border-border/30 mb-0.5 select-none">
                      <span className="text-[11px] font-semibold text-foreground/80 tracking-tight">
                        {isVi ? matchingHub.titleVi : matchingHub.titleEn}
                      </span>
                    </div>

                    {/* Sub-tabs List */}
                    <div className="flex flex-col gap-0.5">
                      {matchingHub.subTabs.map((st) => {
                        const subActive = st.id === activeSubTabId;
                        const SubIcon = st.icon;
                        const subLabel = isVi ? st.labelVi : st.labelEn;

                        return (
                          <Link
                            key={st.id}
                            to={st.href as any}
                            className={cn(
                              "group/item relative flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors cursor-pointer select-none",
                              subActive
                                ? "bg-primary/15 text-primary font-medium"
                                : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
                            )}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <SubIcon
                                className={cn(
                                  "size-3.5 shrink-0 transition-colors",
                                  subActive
                                    ? "text-primary"
                                    : "text-muted-foreground/80 group-hover/item:text-foreground"
                                )}
                              />
                              <span className="truncate text-[12px]">{subLabel}</span>
                            </div>

                            {subActive && (
                              <span className="size-1 rounded-full bg-primary shrink-0" />
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  </HoverCardContent>
                </HoverCard>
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
          <div className="hidden xl:inline-flex items-center rounded-md glass-chip px-1.5 py-0.5 shadow-2xs">
            <DualClock variant="topbar" live />
          </div>

          {/* System Status Badge - Model Only */}
          <div className="hidden 2xl:flex items-center gap-1">
            <Badge
              variant="outline"
              className="font-mono text-[9.5px] glass-chip border-transparent text-muted-foreground/80 px-1.5 py-0.5"
            >
              <SparklesIcon className="size-2.5 text-primary mr-0.5" />
              {settings.modelId || MODEL_ID}
            </Badge>
          </div>

          {/* Action Controls */}
          <div className="flex items-center gap-0.5 sm:gap-1">
            {/* AI Copilot Quick Drawer */}
            <ChatDrawer className="size-7.5 rounded-md" iconClassName="size-3.5" />
            <ThemeToggle className="size-7.5 rounded-md" iconClassName="size-3.5" />
            <SettingsSheet
              settings={settings}
              onChange={onSettingsChange}
              modelId={MODEL_ID}
              trigger={
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7.5 rounded-md text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  title="Cài đặt hệ thống"
                  aria-label="Cài đặt hệ thống"
                >
                  <Settings2Icon className="size-3.5" />
                </Button>
              }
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
        <header className="glass-surface flex h-10 shrink-0 items-center justify-between gap-1.5 sm:gap-2 rounded-lg px-2 shadow-xs sm:px-3 min-w-0 overflow-hidden" />
      }
    >
      <DeskTopbarInner {...props} />
    </Suspense>
  );
}

export { MODEL_ID, HUB_SECTIONS };
export type { SubNavItem, HubSection };
