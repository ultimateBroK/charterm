"use client";

import { useMemo } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  SearchIcon,
  Settings2Icon,
  ShieldCheckIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import { IconMorph } from "@/components/ui/icon-morph";
import {
  HUB_SUBTABS,
  SHELL_HUBS,
  isSubtabActive,
  resolveDemoAwareHref,
  type SubtabItem,
} from "@/lib/shell/nav";
import { useI18n } from "@/lib/i18n";
import { getBrand } from "@/lib/brand";
import { ProductLogo } from "@/components/brand/product-logo";
import { ChatDrawer } from "@/components/layout/chat-drawer";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { SettingsSheet } from "@/components/layout/settings-sheet";
import { Badge } from "@/components/panelui/badge";
import { Micro } from "@/components/panelui/micro";
import { Breadcrumb } from "@/components/panelui/breadcrumb";
import { Button } from "@/components/panelui/button";
import { FROSTED_GLASS_FILL } from "@/components/panelui/frosted-surface";
import { NavigationMenu } from "@/components/panelui/navigation-menu";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Switch } from "@/components/panelui/switch";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse } from "@/lib/desk";
import {
  DEFAULT_LAB_SETTINGS,
  DEFAULT_TRADING_SOUND_SETTINGS,
  isTradingSoundAudible,
  sanitizeTradingSoundSettings,
  toggleTradingSoundMute,
  type LabSettings,
} from "@/lib/lab-settings";
import {
  playTradingSound,
  stopAllTradingSounds,
  unlockTradingAudio,
} from "@/lib/audio/trading-sound";
import { cn } from "@/lib/utils";
import { getBlogPostTitleBySlug } from "@/lib/blog/post-titles";
import { NavAnchor } from "./nav-anchor";

export { HUB_SUBTABS, type SubtabItem };

type CommandBarProps = {
  commandPaletteOpen?: boolean;
  onOpenCommandPalette?: () => void;
  onOpenMobileCockpit?: () => void;
  showMobileCockpitTrigger?: boolean;
  settings?: LabSettings;
  onSettingsChange?: (next: LabSettings) => void;
  settingsOpen?: boolean;
  onSettingsOpenChange?: (open: boolean) => void;
  className?: string;
};

export function CommandBar({
  commandPaletteOpen = false,
  onOpenCommandPalette,
  onOpenMobileCockpit,
  showMobileCockpitTrigger = false,
  settings = DEFAULT_LAB_SETTINGS,
  onSettingsChange = () => {},
  settingsOpen,
  onSettingsOpenChange,
  className,
}: CommandBarProps) {
  const brand = getBrand();
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);
  const isDemoRoute = location.pathname === "/demo";
  const isPortfolioRoute = location.pathname === "/portfolio" || location.pathname.startsWith("/portfolio/");
  const demo = isDemoRoute || (isPortfolioRoute && searchParams.get("mode") === "demo");
  const pathname = isDemoRoute ? "/" : location.pathname || "/";
  const isMacroRoute = pathname === "/macro";
  const separateSubtabs = isMacroRoute || pathname === "/portfolio";
  // Fetch calendar events to detect high-impact news window (30m before/after) outside /macro
  const { data: calendarData } = useDeskFetch<DeskCalendarResponse>(
    isMacroRoute ? null : "/api/desk/calendar?scope=next_24h&limit=4"
  );

  const upcomingHighImpact = useMemo(() => {
    if (!calendarData?.events) return null;
    const now = Date.now();
    for (const ev of calendarData.events) {
      if (ev.impact === "high") {
        const t = new Date(ev.at).getTime();
        const diffMin = (t - now) / 60000;
        if (diffMin >= -15 && diffMin <= 30) {
          return { event: ev, diffMin: Math.round(diffMin) };
        }
      }
    }
    return null;
  }, [calendarData]);
  const currentTab = searchParams?.get("tab");

  const currentHubInfo = useMemo(() => {
    if (pathname === "/") {
      return { key: "terminal", label: "Terminal", rootHref: "/" };
    }
    const found = SHELL_HUBS.find((h) => h.href !== "/" && pathname.startsWith(h.href));
    if (!found) {
      return { key: "terminal", label: "Terminal", rootHref: "/" };
    }
    const label =
      found.key === "ai"
        ? "Assistant"
        : isVi
          ? found.labelVi
          : found.labelEn;
    return { key: found.key, label, rootHref: found.href };
  }, [pathname, isVi]);

  const activeSubtabs = HUB_SUBTABS[currentHubInfo.rootHref] || [];
  const hasSubtabs = activeSubtabs.length > 1;
  const isChatHub = currentHubInfo.key === "ai";
  const isBlogPost = pathname.startsWith("/blog/");
  const activeBlogSlug = isBlogPost ? pathname.replace(/^\/blog\//, "").split("/")[0] : "";
  const activeBlogTitle = activeBlogSlug ? getBlogPostTitleBySlug(activeBlogSlug) : undefined;

  return (
    <header
      className={cn(
        "relative mx-1.5 h-[calc(2.875rem+env(safe-area-inset-top,0px))] md:h-[calc(2.25rem+env(safe-area-inset-top,0px))] pointer-fine:h-[calc(2rem+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)] px-3 sm:px-3.5 rounded-b-2xl border-x border-b border-border-strong/80 dark:border-white/[0.16] bg-card/88 dark:bg-black/95 backdrop-blur-xl backdrop-saturate-150 shadow-none shrink-0 select-none z-20",
        hasSubtabs
          ? "flex items-center justify-between lg:grid lg:grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] gap-1.5 sm:gap-2"
          : "flex items-center gap-1.5 sm:gap-2",
        currentHubInfo.key === "terminal" && "max-[359px]:px-1.5",
        separateSubtabs && "max-md:grid max-md:grid-cols-[1fr_auto] max-md:h-auto! max-md:gap-y-0 max-md:pt-[calc(env(safe-area-inset-top,0px)+0.25rem)]",
        className
      )}
    >
      {/* Left Identity Plate */}
      <div className={cn("flex items-center gap-1.5 min-w-0 h-full", !hasSubtabs && "flex-1")}>
        <Breadcrumb
          size="sm"
          separator="/"
          aria-label={isVi ? "Đường dẫn phân hệ" : "Breadcrumb"}
          className={cn("w-auto", hasSubtabs ? "shrink-0" : "shrink")}
        >
          <Breadcrumb.List
            className={cn(
              "gap-1.5",
              currentHubInfo.key === "terminal" && "max-[359px]:gap-0",
              (hasSubtabs || isChatHub || currentHubInfo.key === "terminal") &&
                "[&>[data-slot=breadcrumb-separator]]:hidden sm:[&>[data-slot=breadcrumb-separator]]:flex"
            )}
          >
            <Breadcrumb.Item className="shrink-0">
              <Breadcrumb.Link
                render={<NavAnchor to="/" />}
                title={`${brand.name} Terminal`}
                className="inline-flex items-center justify-center gap-2 min-h-10 md:min-h-8 pointer-fine:min-h-6 min-w-10 md:min-w-8 pointer-fine:min-w-0 px-1.5 pointer-fine:px-1 -ml-1 rounded-md text-foreground/90 hover:text-foreground no-underline touch-manipulation"
              >
                <ProductLogo markClassName="size-[22px] md:size-[18px]" showName={false} />
                <span className="font-semibold text-body tracking-tight hidden sm:inline">
                  {brand.name}
                </span>
              </Breadcrumb.Link>
            </Breadcrumb.Item>

            {hasSubtabs ? (
              <Breadcrumb.Item className={separateSubtabs ? "flex" : "hidden sm:flex"}>
                <Breadcrumb.Link
                  render={<NavAnchor to={currentHubInfo.rootHref} />}
                  className="inline-flex items-center min-h-6 px-1 rounded-md text-caption font-semibold tracking-tight text-foreground"
                >
                  {currentHubInfo.label}
                </Breadcrumb.Link>
              </Breadcrumb.Item>
            ) : isChatHub ? (
              <Breadcrumb.Item className="hidden sm:flex">
                <Breadcrumb.Link
                  render={<NavAnchor to="/chat" />}
                  className="inline-flex items-center min-h-6 px-1 rounded-md text-caption font-medium tracking-tight"
                >
                  {currentHubInfo.label}
                </Breadcrumb.Link>
              </Breadcrumb.Item>
            ) : isBlogPost ? (
              <>
                <Breadcrumb.Item>
                  <Breadcrumb.Link
                    render={<NavAnchor to="/blog" />}
                    className="inline-flex items-center min-h-7 px-1 rounded-md text-caption font-semibold tracking-tight text-foreground"
                  >
                    {currentHubInfo.label}
                  </Breadcrumb.Link>
                </Breadcrumb.Item>
                {activeBlogTitle ? (
                  <Breadcrumb.Item className="hidden sm:flex min-w-0">
                    <Breadcrumb.Page className="inline-flex items-center min-h-7 px-1 text-caption font-medium tracking-tight min-w-0 max-w-[240px] md:max-w-[360px]">
                      <span className="truncate" title={activeBlogTitle}>
                        {activeBlogTitle}
                      </span>
                    </Breadcrumb.Page>
                  </Breadcrumb.Item>
                ) : null}
              </>
            ) : (
              <Breadcrumb.Item className={pathname === "/" ? "hidden sm:flex" : undefined}>
                <Breadcrumb.Page className="inline-flex items-center min-h-7 px-1 max-[359px]:px-0 text-caption font-semibold">
                  {currentHubInfo.label}
                </Breadcrumb.Page>
              </Breadcrumb.Item>
            )}
          </Breadcrumb.List>
        </Breadcrumb>

        {(pathname === "/" || (isPortfolioRoute && currentTab !== "gate")) && (
          <label
            data-slot="terminal-mode-switch"
            className={cn(
              "inline-flex h-7 md:h-6 pointer-fine:h-[1.375rem] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-1.5 text-micro leading-none select-none touch-manipulation transition-colors duration-200",
              demo
                ? "border-warn/35 bg-warn/8"
                : "border-border/75 bg-muted/40 dark:bg-white/[0.03]",
            )}
            title={
              demo
                ? isVi
                  ? "Đang ở chế độ Demo: nhấn để chuyển về Prop Firm"
                  : "Demo mode: click to switch to Prop Firm"
                : isVi
                  ? "Đang ở chế độ Prop Firm: nhấn để chuyển sang Demo"
                  : "Prop Firm mode: click to switch to Demo"
            }
          >
            <span
              className={cn(
                "hidden sm:inline-flex items-center gap-1 ps-0.5 font-medium transition-colors duration-200",
                !demo ? "text-primary font-semibold" : "text-muted-foreground/75",
              )}
            >
              <ShieldCheckIcon className="size-3 shrink-0" />
              <span>Prop Firm</span>
            </span>
            <Switch
              size="xs"
              color="warning"
              checked={demo}
              data-gate-demo={demo ? "" : undefined}
              label={
                demo
                  ? isVi
                    ? "Thoát Demo Trading"
                    : "Exit Demo Trading"
                  : "Demo Trading"
              }
              onCheckedChange={(checked) => {
                if (isPortfolioRoute) {
                  void navigate({
                    to: "/portfolio",
                    search: (prev) => {
                      const next: Record<string, unknown> = { ...prev };
                      if (checked) next.mode = "demo";
                      else delete next.mode;
                      return next;
                    },
                    replace: true,
                  });
                } else {
                  void navigate({
                    to: checked ? "/demo" : "/",
                    search: true,
                  });
                }
              }}
            />
            <span
              className={cn(
                "inline-flex items-center gap-1 pe-0.5 font-medium transition-colors duration-200",
                demo ? "text-warn font-semibold" : "text-muted-foreground/75",
              )}
            >
              <span>Demo</span>
            </span>
          </label>
        )}

        {/* Subtabs fallback inline on narrow viewports (< lg) */}
        {!hasSubtabs ? <div id="chat-topbar-target" className="contents" /> : null}
      </div>

      {/* Center Section Views (Multi-view hubs only — borderless precision underline tabs) */}
      {hasSubtabs && (
        <NavigationMenu
          variant="bar"
          aria-label={isVi ? "Mục con trong phân hệ" : "Section views"}
          className={cn(
            "flex-1 min-w-0 max-w-full lg:flex-initial lg:w-fit h-full lg:justify-self-center",
            separateSubtabs && "max-md:row-start-2 max-md:col-span-full max-md:w-full max-md:h-10",
          )}
          barClassName="h-full w-full lg:w-fit min-w-0 max-w-full gap-0.5 rounded-none bg-transparent px-0 shadow-none ring-0"
        >
          <NavigationMenu.List className={cn(separateSubtabs && "max-md:w-full max-md:justify-evenly! max-md:px-0", "m-0 px-1 py-0.5 gap-0.5 sm:gap-1 h-full max-w-full overflow-x-auto scrollbar-none items-center justify-start lg:justify-center-safe [&_[data-slot=navigation-menu-highlight]]:rounded-full [&_[data-slot=navigation-menu-highlight]]:top-1 [&_[data-slot=navigation-menu-highlight]]:h-[calc(100%-0.5rem)]")}>
            {activeSubtabs.map((tab) => {
              const active = isSubtabActive(pathname, currentTab, tab);
              const fullLabel = isVi ? tab.labelVi : tab.labelEn;
              const shortLabel = isVi ? tab.shortLabelVi : tab.shortLabelEn;
              return (
                <NavigationMenu.Item key={tab.id} className="shrink-0 h-full flex items-center">
                  <NavigationMenu.Link
                    active={active}
                    render={<NavAnchor to={resolveDemoAwareHref(tab.href, demo)} />}
                    className={cn(
                      "relative h-8 md:h-7 pointer-fine:h-[1.625rem] rounded-full px-1.5 sm:px-3 text-caption font-medium touch-manipulation transition-[color,background-color,box-shadow] duration-150 shrink-0",
                      "text-muted-foreground hover:text-foreground hover:bg-foreground/[0.05] dark:hover:bg-white/[0.06]",
                      "data-active:bg-foreground/[0.085] dark:data-active:bg-white/[0.12] data-active:text-foreground data-active:backdrop-blur-md data-active:shadow-[inset_0_0_0_1px_rgb(15_23_42/0.12)] dark:data-active:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.15)] data-active:font-semibold data-active:hover:bg-foreground/[0.11] dark:data-active:hover:bg-white/[0.15]",
                      "forced-colors:data-active:border forced-colors:data-active:border-[Highlight]",
                      separateSubtabs && "max-md:h-9! max-md:rounded-lg max-md:px-2",
                      pathname === "/portfolio" && "max-sm:px-1 max-[360px]:text-micro",
                    )}
                  >
                    {shortLabel && shortLabel !== fullLabel ? (
                      <>
                        <span className="xl:hidden">{shortLabel}</span>
                        <span className="hidden xl:inline">{fullLabel}</span>
                      </>
                    ) : (
                      <span>{fullLabel}</span>
                    )}
                  </NavigationMenu.Link>
                </NavigationMenu.Item>
              );
            })}
          </NavigationMenu.List>
        </NavigationMenu>
      )}

      {/* Right Side: Hazard Banner + Single ⌘K Trigger + Recessed Utility Control Well */}
      <div className="ml-auto lg:ml-0 flex items-center gap-1 sm:gap-1.5 justify-self-end shrink-0">
        {/* Mobile/Tablet Cockpit Drawer Trigger (< xl on Terminal) */}
        {showMobileCockpitTrigger && onOpenMobileCockpit && (
          <Button
            variant="outline"
            size="xs"
            shape="pill"
            onClick={onOpenMobileCockpit}
            className={cn(
              "xl:hidden gap-1 h-8 pointer-fine:h-7 px-2.5 min-w-8 font-medium border-border/80 shadow-[var(--btn-frosted-shadow)] text-foreground/85 hover:not-disabled:border-border-strong hover:not-disabled:bg-accent/75 dark:hover:not-disabled:bg-input/45 hover:not-disabled:text-foreground touch-manipulation",
              FROSTED_GLASS_FILL,
            )}
            title={isVi ? "Mở Thanh Ngữ Cảnh & Khiên Quỹ" : "Open Trading Cockpit"}
            aria-label={isVi ? "Mở Thanh Ngữ Cảnh & Khiên Quỹ" : "Open Trading Cockpit"}
          >
            <ShieldCheckIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="hidden min-[400px]:inline">Cockpit</span>
          </Button>
        )}
        {/* 1. Cảnh báo tin tức mạnh khẩn cấp (Hazard Banner) */}
        {!isMacroRoute && upcomingHighImpact && (
          <Badge
            variant="warning"
            size="sm"
            dot
            className="hidden lg:inline-flex"
            title={
              isVi
                ? `Cảnh báo tin tức mạnh: ${upcomingHighImpact.event.title}. Playbook 8.7 & 9.2: khóa lệnh trước/sau 15 phút.`
                : `High-impact news warning: ${upcomingHighImpact.event.title}. Playbook 8.7 & 9.2: lockout 15m before/after.`
            }
          >
            <AlertTriangleIcon className="size-3 shrink-0" aria-hidden="true" />
            <span className="truncate max-w-24 xl:max-w-32 2xl:max-w-40">
              {upcomingHighImpact.event.title}
            </span>
            <span className="font-bold">
              {upcomingHighImpact.diffMin > 0 ? (
                <span className="inline-flex items-baseline font-mono tabular-nums">
                  -<RollingNumber value={upcomingHighImpact.diffMin} />m
                </span>
              ) : (
                "LIVE"
              )}
            </span>
          </Badge>
        )}

        {/* 2. Nút kích hoạt Command Palette ⌘K (PanelUI Command #examples trigger pattern) */}
        <Button
          variant="outline"
          size="xs"
          shape="pill"
          onClick={onOpenCommandPalette}
          aria-expanded={Boolean(commandPaletteOpen)}
          aria-haspopup="dialog"
          className={cn(
            "group hidden sm:inline-flex items-center gap-2 h-7 min-w-7 pointer-fine:h-6 pointer-fine:min-w-0 px-2.5 xl:w-44 justify-between rounded-full border text-muted-foreground touch-manipulation",
            "transition-[color,background-color,border-color] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            commandPaletteOpen
              ? "border-foreground/30 bg-foreground/[0.12] text-foreground"
              : "border-border/80 bg-card/90 hover:not-disabled:border-border-strong hover:not-disabled:bg-accent/75 dark:hover:not-disabled:bg-input/45 hover:not-disabled:text-foreground",
          )}
          title={isVi ? "Mở bảng lệnh (⌘K)" : "Open Command Palette (⌘K)"}
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <SearchIcon
              className={cn(
                "size-3.5 shrink-0 transition-colors duration-150",
                commandPaletteOpen ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
              )}
              aria-hidden="true"
            />
            <span className="hidden xl:inline text-micro font-sans truncate text-muted-foreground/85 group-hover:text-foreground transition-colors">
              {isVi ? "Tìm" : "Search"}
            </span>
          </span>
          <span className="inline-flex items-center gap-0.5 shrink-0" aria-hidden="true">
            <Micro.Kbd className="h-4 min-w-4 rounded border border-border/75 bg-foreground/[0.06] px-1 text-micro font-medium leading-none text-foreground/75 ring-0 transition-colors group-hover:border-border-strong group-hover:text-foreground">
              ⌘
            </Micro.Kbd>
            <Micro.Kbd className="h-4 min-w-4 rounded border border-border/75 bg-foreground/[0.06] px-1 text-micro font-medium leading-none text-foreground/75 ring-0 transition-colors group-hover:border-border-strong group-hover:text-foreground">
              K
            </Micro.Kbd>
          </span>
        </Button>

        {/* 3. Recessed Utility Control Well (AI · Sound · Theme · Settings) */}
        <div className="inline-flex items-center h-9 md:h-7 pointer-fine:h-6 gap-1 md:gap-0.5 rounded-full border border-border/80 bg-card/90 px-1 md:p-0.5">
          {!isChatHub && (
            <ChatDrawer className="size-7 md:size-[22px] pointer-fine:size-5 rounded-full touch-manipulation" iconClassName="size-4 md:size-3.5" />
          )}

          {/* Quick Trading Sound Mute Toggle */}
          {(() => {
            const tradingSound = sanitizeTradingSoundSettings(
              settings.tradingSounds ?? DEFAULT_TRADING_SOUND_SETTINGS,
            );
            const soundEnabled = isTradingSoundAudible(tradingSound);
            return (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => {
                  const nextTradingSound = toggleTradingSoundMute(tradingSound);
                  if (isTradingSoundAudible(nextTradingSound)) {
                    unlockTradingAudio();
                    playTradingSound("sl_tp_modify", {
                      volume: Math.max(0.25, nextTradingSound.volume),
                      pack: nextTradingSound.pack,
                      voiceLang: nextTradingSound.voiceLang,
                    });
                  } else {
                    stopAllTradingSounds();
                  }
                  onSettingsChange({
                    ...settings,
                    tradingSounds: nextTradingSound,
                  });
                }}
                className={cn(
                  "inline-flex size-7 md:size-[22px] pointer-fine:size-5 rounded-full touch-manipulation transition-[color,background-color] duration-150",
                  soundEnabled
                    ? "text-foreground/85 hover:text-foreground"
                    : "text-muted-foreground/75 hover:text-foreground",
                )}
                title={
                  soundEnabled
                    ? isVi
                      ? "Âm thanh Trading: BẬT (bấm để tắt tiếng)"
                      : "Trading Sounds: ON (click to mute)"
                    : isVi
                      ? "Âm thanh Trading: TẮT (bấm để bật)"
                      : "Trading Sounds: MUTED (click to unmute)"
                }
                aria-label={
                  soundEnabled
                    ? isVi
                      ? "Tắt âm thanh Trading"
                      : "Mute Trading Sounds"
                    : isVi
                      ? "Bật âm thanh Trading"
                      : "Unmute Trading Sounds"
                }
                aria-pressed={soundEnabled}
              >
                <IconMorph
                  active={soundEnabled}
                  iconOn={<Volume2Icon className="size-4 md:size-3.5" aria-hidden="true" />}
                  iconOff={<VolumeXIcon className="size-4 md:size-3.5" aria-hidden="true" />}
                />
              </Button>
            );
          })()}

          {/* Theme Toggle */}
          <ThemeToggle className="size-7 md:size-[22px] pointer-fine:size-5 rounded-full touch-manipulation" iconClassName="size-4 md:size-3.5" />

          {/* Settings Sheet */}
          <SettingsSheet
            settings={settings}
            onChange={onSettingsChange}
            open={settingsOpen}
            onOpenChange={onSettingsOpenChange}
            modelId={
              process.env.PUBLIC_DEEPSEEK_MODEL ||
              process.env.NEXT_PUBLIC_DEEPSEEK_MODEL ||
              "deepseek-flash"
            }
            trigger={
              <Button
                variant="ghost"
                size="icon-xs"
                aria-expanded={Boolean(settingsOpen)}
                className={cn(
                  "inline-flex size-7 md:size-[22px] pointer-fine:size-5 rounded-full touch-manipulation transition-[color,background-color] duration-200",
                  settingsOpen
                    ? "bg-foreground/[0.12] text-foreground ring-1 ring-inset ring-border-strong"
                    : "text-muted-foreground hover:text-foreground",
                )}
                title={isVi ? "Cài đặt hệ thống" : "System Settings"}
                aria-label={isVi ? "Cài đặt hệ thống" : "System Settings"}
              >
                <Settings2Icon
                  className={cn(
                    "size-4 md:size-3.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                    settingsOpen && "rotate-90",
                  )}
                  aria-hidden="true"
                />
              </Button>
            }
          />
        </div>
      </div>
    </header>
  );
}
