"use client";

import { useMemo } from "react";
import { useLocation } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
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
  type SubtabItem,
} from "@/lib/shell/nav";
import { useI18n } from "@/lib/i18n";
import { getBrand } from "@/lib/brand";
import { ProductLogo } from "@/components/brand/product-logo";
import { ChatDrawer } from "@/components/layout/chat-drawer";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { SettingsSheet } from "@/components/layout/settings-sheet";
import { Badge } from "@/components/panelui/badge";
import { Breadcrumb } from "@/components/panelui/breadcrumb";
import { Button } from "@/components/panelui/button";
import { NavigationMenu } from "@/components/panelui/navigation-menu";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse } from "@/lib/desk";
import {
  DEFAULT_LAB_SETTINGS,
  DEFAULT_TRADING_SOUND_SETTINGS,
  sanitizeTradingSoundSettings,
  type LabSettings,
} from "@/lib/lab-settings";
import { playTradingSound, unlockTradingAudio } from "@/lib/audio/trading-sound";
import { cn } from "@/lib/utils";
import { NavAnchor } from "./nav-anchor";

export { HUB_SUBTABS, type SubtabItem };

type CommandBarProps = {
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
  const pathname = location.pathname || "/";
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);
  const isMacroRoute = pathname === "/macro";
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
        ? "AI Copilot"
        : isVi
          ? found.labelVi
          : found.labelEn;
    return { key: found.key, label, rootHref: found.href };
  }, [pathname, isVi]);

  const activeSubtabs = HUB_SUBTABS[currentHubInfo.rootHref] || [];
  const hasSubtabs = activeSubtabs.length > 1;
  const isChatHub = currentHubInfo.key === "ai";

  return (
    <header
      className={cn(
        "flex items-center gap-1.5 sm:gap-2 h-[calc(2.25rem+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)] px-2 sm:px-2.5 border-b border-border-subtle bg-background shrink-0 select-none z-20",
        className
      )}
    >
      {/* Left Navigation Cluster: Breadcrumb + Segmented Section Tabs */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1 h-full">
        <Breadcrumb
          size="sm"
          separator="/"
          aria-label={isVi ? "Đường dẫn phân hệ" : "Breadcrumb"}
          className={cn("w-auto", hasSubtabs ? "shrink-0" : "shrink")}
        >
          <Breadcrumb.List
            className={cn(
              "gap-1.5",
              hasSubtabs &&
                "[&>[data-slot=breadcrumb-separator]]:hidden lg:[&>[data-slot=breadcrumb-separator]]:flex",
              isChatHub &&
                "[&>[data-slot=breadcrumb-separator]]:hidden sm:[&>[data-slot=breadcrumb-separator]]:flex"
            )}
          >
            <Breadcrumb.Item className="shrink-0">
              <Breadcrumb.Link
                render={<NavAnchor to="/" />}
                title={`${brand.name} · Terminal`}
                className="inline-flex items-center justify-center gap-2 min-h-9 pointer-fine:min-h-7 min-w-9 pointer-fine:min-w-0 px-1.5 pointer-fine:px-1 -ml-1 rounded-md text-foreground/90 hover:text-foreground no-underline touch-manipulation"
              >
                <ProductLogo markClassName="size-[18px]" showName={false} />
                <span className="font-semibold text-body tracking-tight hidden sm:inline">
                  {brand.name}
                </span>
              </Breadcrumb.Link>
            </Breadcrumb.Item>

            {hasSubtabs ? (
              <Breadcrumb.Item className="hidden lg:flex">
                <Breadcrumb.Link
                  render={<NavAnchor to={currentHubInfo.rootHref} />}
                  className="inline-flex items-center min-h-7 px-1 rounded-md text-caption font-medium tracking-tight"
                >
                  {currentHubInfo.label}
                </Breadcrumb.Link>
              </Breadcrumb.Item>
            ) : isChatHub ? (
              <Breadcrumb.Item className="hidden sm:flex">
                <Breadcrumb.Link
                  render={<NavAnchor to="/chat" />}
                  className="inline-flex items-center min-h-7 px-1 rounded-md text-caption font-medium tracking-tight"
                >
                  {currentHubInfo.label}
                </Breadcrumb.Link>
              </Breadcrumb.Item>
            ) : (
              <Breadcrumb.Item>
                <Breadcrumb.Page className="inline-flex items-center min-h-7 px-1 text-caption font-semibold tracking-tight">
                  {currentHubInfo.label}
                </Breadcrumb.Page>
              </Breadcrumb.Item>
            )}
          </Breadcrumb.List>
        </Breadcrumb>

        {/* Subtabs rendered only for multi-view hubs (/macro, /portfolio, /playbook) — PanelUI NavigationMenu bar */}
        {hasSubtabs && (
          <>
            <span
              aria-hidden="true"
              className="hidden lg:block w-px h-4 bg-border-subtle mx-1 shrink-0"
            />
            <NavigationMenu
              variant="bar"
              aria-label={isVi ? "Mục con trong phân hệ" : "Section views"}
              className="w-fit min-w-0 max-w-full"
              barClassName="h-8 pointer-fine:h-7 w-fit gap-0.5 rounded-[10px] pointer-fine:rounded-lg bg-muted/70 px-0.5 ring-1 ring-border-subtle"
            >
              <NavigationMenu.List className="m-0 p-0 gap-0.5">
                {activeSubtabs.map((tab) => {
                  const active = isSubtabActive(pathname, currentTab, tab);
                  const fullLabel = isVi ? tab.labelVi : tab.labelEn;
                  const shortLabel = isVi ? tab.shortLabelVi : tab.shortLabelEn;
                  return (
                    <NavigationMenu.Item key={tab.id} className="shrink-0">
                      <NavigationMenu.Link
                        active={active}
                        render={<NavAnchor to={tab.href} />}
                        className={cn(
                          "h-7 pointer-fine:h-6 rounded-[7px] pointer-fine:rounded-[6px] px-2 sm:px-2.5 lg:px-3 text-caption sm:text-body font-medium touch-manipulation",
                          "data-active:bg-card data-active:ring-1 data-active:ring-border data-active:shadow-xs data-active:text-foreground data-active:font-semibold forced-colors:data-active:border-2 forced-colors:data-active:border-[Highlight]",
                          !active && "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {shortLabel && shortLabel !== fullLabel ? (
                          <>
                            <span className="lg:hidden">{shortLabel}</span>
                            <span className="hidden lg:inline">{fullLabel}</span>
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
          </>
        )}

        {/* Portal target for Chat Workspace header controls */}
        <div id="chat-topbar-target" className="contents" />
      </div>

      {/* Right Side: Hazard Banner + ⌘K + Mobile Cockpit + Copilot + Theme + Settings */}
      <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5 shrink-0">
        {/* Mobile/Tablet Cockpit Drawer Trigger (< xl on Terminal) */}
        {showMobileCockpitTrigger && onOpenMobileCockpit && (
          <Button
            variant="outline"
            size="xs"
            onClick={onOpenMobileCockpit}
            className="xl:hidden gap-1 h-9 pointer-fine:h-7 min-w-9 font-semibold text-primary hover:not-disabled:text-primary touch-manipulation"
            title={isVi ? "Mở Thanh Ngữ Cảnh & Khiên Quỹ" : "Open Trading Cockpit"}
            aria-label={isVi ? "Mở Thanh Ngữ Cảnh & Khiên Quỹ" : "Open Trading Cockpit"}
          >
            <ShieldCheckIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden min-[400px]:inline">Cockpit</span>
          </Button>
        )}
        {/* 1. Cảnh báo tin tức mạnh khẩn cấp (Hazard Banner) */}
        {!isMacroRoute && upcomingHighImpact && (
          <Badge
            variant="warning"
            size="sm"
            dot="pulse"
            className="hidden lg:inline-flex"
            title={
              isVi
                ? `Cảnh báo tin tức mạnh: ${upcomingHighImpact.event.title}. Quy tắc Playbook 8.7 & 9.2: Chặn vào lệnh trước/sau 15 phút.`
                : `High-impact news warning: ${upcomingHighImpact.event.title}. Playbook 8.7 & 9.2 rules: Lockout 15m before/after.`
            }
          >
            <AlertTriangleIcon className="size-3 shrink-0" aria-hidden="true" />
            <span className="truncate max-w-[110px] sm:max-w-[160px]">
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

        {/* 2. Nút kích hoạt Command Palette ⌘K */}
        <Button
          variant="outline"
          size="xs"
          onClick={onOpenCommandPalette}
          className="hidden sm:inline-flex gap-1.5 h-9 min-w-9 pointer-fine:h-7 pointer-fine:min-w-0 font-mono text-muted-foreground touch-manipulation"
          title={isVi ? "Mở bảng lệnh (⌘K)" : "Open Command Palette (⌘K)"}
        >
          <span>⌘K</span>
        </Button>

        {/* 3. AI Copilot Drawer */}
        {!isChatHub && (
          <ChatDrawer className="size-9 pointer-fine:size-7 touch-manipulation" iconClassName="size-4 pointer-fine:size-3.5" />
        )}


        {/* 4. Quick Trading Sound Mute Toggle */}
        {(() => {
          const tradingSound = sanitizeTradingSoundSettings(
            settings.tradingSounds ?? DEFAULT_TRADING_SOUND_SETTINGS,
          );
          const soundEnabled = tradingSound.enabled && tradingSound.volume > 0;
          return (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => {
                const nextEnabled = !tradingSound.enabled;
                if (nextEnabled) {
                  unlockTradingAudio();
                  playTradingSound("sl_tp_modify", {
                    volume: Math.max(0.25, tradingSound.volume),
                    pack: tradingSound.pack,
                    voiceLang: tradingSound.voiceLang,
                  });
                }
                onSettingsChange({
                  ...settings,
                  tradingSounds: { ...tradingSound, enabled: nextEnabled },
                });
              }}
              className={cn(
                "inline-flex size-9 pointer-fine:size-7 touch-manipulation transition-[color,background-color,transform] duration-150 active:scale-95",
                soundEnabled ? "text-primary" : "text-muted-foreground",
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
                iconOn={<Volume2Icon className="size-4 pointer-fine:size-3.5" aria-hidden="true" />}
                iconOff={<VolumeXIcon className="size-4 pointer-fine:size-3.5" aria-hidden="true" />}
              />
            </Button>
          );
        })()}

        {/* 5. Theme Toggle */}
        <ThemeToggle className="size-9 pointer-fine:size-7 touch-manipulation" iconClassName="size-4 pointer-fine:size-3.5" />

        {/* 6. Settings Sheet */}
        <SettingsSheet
          settings={settings}
          onChange={onSettingsChange}
          open={settingsOpen}
          onOpenChange={onSettingsOpenChange}
          modelId={process.env.NEXT_PUBLIC_DEEPSEEK_MODEL || "deepseek-flash"}
          trigger={
            <Button
              variant="ghost"
              size="icon-xs"
              aria-expanded={Boolean(settingsOpen)}
              className={cn(
                "inline-flex size-9 pointer-fine:size-7 touch-manipulation transition-[color,background-color,box-shadow,transform] duration-200 active:scale-95",
                settingsOpen
                  ? "bg-primary/15 text-primary ring-1 ring-inset ring-primary/35 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                  : "text-muted-foreground",
              )}
              title={isVi ? "Cài đặt hệ thống" : "System Settings"}
              aria-label={isVi ? "Cài đặt hệ thống" : "System Settings"}
            >
              <Settings2Icon
                className={cn(
                  "size-4 pointer-fine:size-3.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                  settingsOpen && "rotate-90",
                )}
                aria-hidden="true"
              />
            </Button>
          }
        />
      </div>
    </header>
  );
}
