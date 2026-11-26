"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
} from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { ChevronUpIcon, PinIcon, PinOffIcon } from "lucide-react";
import { HUB_SUBTABS, SHELL_HUBS, isSubtabActive } from "@/lib/shell/nav";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { NavigationMenu } from "@/components/panelui/navigation-menu";
import { NavAnchor } from "./nav-anchor";

const NAV_DOCK_PINNED_KEY = "charterm:nav-dock-pinned";

type RailNavProps = {
  onOpenSettings?: () => void;
  embedded?: boolean;
  className?: string;
};

/**
 * Auto-hide floating bottom-center workspace dock for desktop viewports (`md+`).
 * Rests as a minimal edge pill (fixed or embedded inside StatusBar) and glides open smoothly
 * on hover/focus/click, with upward subtab popups for multi-view hubs and an optional Pin toggle.
 */
export function RailNav({ embedded = false, className }: RailNavProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const navigate = useNavigate();
  const { pathname = "/", searchStr = "" } = useLocation();
  const currentTab = useMemo(
    () => new URLSearchParams(searchStr).get("tab"),
    [searchStr],
  );

  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null);
  const dockZoneRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(NAV_DOCK_PINNED_KEY);
      if (stored === "1" || stored === "true") {
        setPinned(true);
      }
    } catch {
      /* ignore storage access errors */
    }
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  const isRevealed =
    pinned || hovered || focusWithin || manualOpen || openSubmenu !== null;

  const activeHubMeta = useMemo(() => {
    const matched =
      SHELL_HUBS.find((hub) =>
        hub.href === "/" ? pathname === "/" : pathname.startsWith(hub.href),
      ) ?? SHELL_HUBS[0];
    const subtabs = HUB_SUBTABS[matched.href] ?? [];
    const activeSub =
      subtabs.length > 1
        ? subtabs.find((tab) => isSubtabActive(pathname, currentTab, tab))
        : undefined;
    const hubLabel = isVi ? matched.labelVi : matched.labelEn;
    const subLabel = activeSub
      ? isVi
        ? (activeSub.shortLabelVi ?? activeSub.labelVi)
        : (activeSub.shortLabelEn ?? activeSub.labelEn)
      : null;
    return {
      hub: matched,
      hubLabel,
      subLabel,
    };
  }, [currentTab, isVi, pathname]);

  const handlePointerEnter = useCallback(() => {
    clearCloseTimer();
    setHovered(true);
  }, [clearCloseTimer]);

  const handlePointerLeave = useCallback(() => {
    clearCloseTimer();
    if (typeof window === "undefined") {
      setHovered(false);
      return;
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setHovered(false);
    }, 200);
  }, [clearCloseTimer]);

  const handleFocusCapture = useCallback(() => {
    clearCloseTimer();
    setFocusWithin(true);
  }, [clearCloseTimer]);

  const handleBlurCapture = useCallback((event: FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget as Node | null;
    if (nextTarget && dockZoneRef.current?.contains(nextTarget)) return;
    setFocusWithin(false);
  }, []);

  const collapseDock = useCallback(() => {
    clearCloseTimer();
    setOpenSubmenu(null);
    setHovered(false);
    setManualOpen(false);
    setFocusWithin(false);
  }, [clearCloseTimer]);

  useEffect(() => {
    if (!isRevealed) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !pinned) {
        collapseDock();
      }
    };
    const onPointerDownOutside = (event: PointerEvent) => {
      if (pinned) return;
      const target = event.target as Node | null;
      if (target && dockZoneRef.current?.contains(target)) return;
      collapseDock();
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDownOutside, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDownOutside, true);
    };
  }, [collapseDock, isRevealed, pinned]);

  const togglePinned = useCallback(() => {
    setPinned((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(NAV_DOCK_PINNED_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      if (!next) {
        setManualOpen(false);
      }
      return next;
    });
  }, []);

  const ActiveIcon = activeHubMeta.hub.icon;

  return (
    <div
      ref={dockZoneRef}
      data-shell-chrome="floating-nav-dock"
      data-revealed={isRevealed ? "true" : "false"}
      data-pinned={pinned ? "true" : "false"}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
      className={cn(
        embedded
          ? "relative hidden md:inline-flex items-center justify-center pointer-events-auto z-40"
          : "pointer-events-none fixed bottom-[30px] inset-x-0 z-40 hidden md:flex flex-col items-center justify-end",
        className,
      )}
    >
      {/* Minimal 5-Dot Workspace Compass Handle (zero duplicated hub/subtab text) */}
      <button
        type="button"
        data-slot="floating-nav-handle"
        aria-label={isVi ? "Mở thanh điều hướng phân hệ" : "Reveal workspace navigation dock"}
        aria-expanded={isRevealed}
        tabIndex={isRevealed ? -1 : 0}
        onClick={() => {
          clearCloseTimer();
          setManualOpen(true);
        }}
        className={cn(
          "group pointer-events-auto relative inline-flex items-center gap-2 rounded-full border border-border/75 bg-card/85 text-[11px] font-medium text-muted-foreground shadow-xs cursor-pointer select-none",
          "hover:border-primary/60 hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          "transition-[transform,opacity,border-color,background-color,color] duration-[220ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          embedded ? "h-5.5 px-2.5" : "mb-1 h-5.5 px-2.5 bg-card/95 shadow-sm",
          isRevealed
            ? embedded
              ? "scale-95 opacity-0 pointer-events-none"
              : "translate-y-2 opacity-0 pointer-events-none"
            : "translate-y-0 scale-100 opacity-95 hover:opacity-100",
        )}
      >
        <ActiveIcon className="size-3 text-primary shrink-0" aria-hidden="true" />
        <span className="inline-flex items-center gap-1" aria-hidden="true">
          {SHELL_HUBS.map((hub) => {
            const isCurrent = hub.key === activeHubMeta.hub.key;
            return (
              <span
                key={hub.key}
                data-slot="workspace-compass-dot"
                data-active={isCurrent ? "true" : "false"}
                className={cn(
                  "rounded-full transition-[width,background-color] duration-200",
                  isCurrent
                    ? "w-3.5 h-1.5 bg-primary"
                    : "size-1.5 bg-muted-foreground/35 group-hover:bg-muted-foreground/60",
                )}
              />
            );
          })}
        </span>
        <ChevronUpIcon
          className="size-3 text-muted-foreground/70 transition-transform duration-200 group-hover:text-primary group-hover:-translate-y-0.5"
          aria-hidden="true"
        />
        <span className="sr-only">
          {activeHubMeta.subLabel
            ? `${activeHubMeta.hubLabel} · ${activeHubMeta.subLabel}`
            : activeHubMeta.hubLabel}
        </span>
      </button>

      {/* Auto-Hide Floating Dock Bar */}
      <div
        className={cn(
          "absolute flex justify-center will-change-transform",
          embedded
            ? "bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2"
            : "bottom-1.5",
          "transition-[transform,opacity] duration-[240ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          isRevealed
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none translate-y-[calc(100%+18px)] scale-[0.96] opacity-0",
        )}
      >
        <NavigationMenu
          variant="dock"
          side="top"
          openOn="hover"
          delay={50}
          closeDelay={140}
          value={openSubmenu}
          onValueChange={(next) => {
            setOpenSubmenu(typeof next === "string" && next.length > 0 ? next : null);
          }}
          aria-label={isVi ? "Chính" : "Primary"}
          barClassName="h-[50px] gap-0.5 rounded-[18px] bg-popover p-1.5 border border-border-strong/80 ring-0 shadow-[0_20px_48px_-14px_rgb(0_0_0/0.7)]"
        >
          <NavigationMenu.List className="m-0 p-0 gap-0.5">
            {SHELL_HUBS.map((hub, idx) => {
              const Icon = hub.icon;
              const label = isVi ? hub.labelVi : hub.labelEn;
              const shortcutHint = `⌘${idx + 1}`;
              const isHubMatch =
                hub.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(hub.href);
              const subtabs = HUB_SUBTABS[hub.href] ?? [];
              const hasSub = subtabs.length > 1;

              const dockButtonClass = cn(
                "h-[38px] min-w-[42px] rounded-[13px] px-3 [&_svg]:size-[18px]",
                "bg-transparent text-muted-foreground hover:text-foreground transition-colors duration-150",
                "data-active:bg-primary/14 data-active:text-primary data-active:after:bg-primary",
              );

              if (hasSub) {
                return (
                  <NavigationMenu.Item key={hub.key} value={hub.key}>
                    <NavigationMenu.Trigger
                      icon={<Icon aria-hidden="true" />}
                      data-active={isHubMatch ? "" : undefined}
                      aria-current={isHubMatch ? "page" : undefined}
                      onClick={() => {
                        navigate({ to: hub.href as any });
                        if (!pinned) collapseDock();
                        else setOpenSubmenu(null);
                      }}
                      className={dockButtonClass}
                    >
                      {label} · {shortcutHint}
                    </NavigationMenu.Trigger>

                    <NavigationMenu.Content className="min-w-[220px] p-1.5 gap-0.5">
                      <div className="flex items-center justify-between gap-2 px-2.5 pt-1 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <span>{label}</span>
                        <span className="font-mono text-[10px] text-muted-foreground/75">
                          {shortcutHint}
                        </span>
                      </div>
                      <NavigationMenu.Group>
                        {subtabs.map((tab) => (
                          <NavigationMenu.Link
                            key={tab.id}
                            href={tab.href}
                            active={
                              isHubMatch && isSubtabActive(pathname, currentTab, tab)
                            }
                            render={<NavAnchor to={tab.href} />}
                            onClick={() => {
                              if (!pinned) collapseDock();
                              else setOpenSubmenu(null);
                            }}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground data-active:bg-primary/14 data-active:text-primary"
                          >
                            {isVi ? tab.labelVi : tab.labelEn}
                          </NavigationMenu.Link>
                        ))}
                      </NavigationMenu.Group>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                );
              }

              return (
                <NavigationMenu.Item key={hub.key}>
                  <NavigationMenu.Link
                    href={hub.href}
                    active={isHubMatch}
                    render={<NavAnchor to={hub.href} />}
                    onClick={() => {
                      if (!pinned) collapseDock();
                      else setOpenSubmenu(null);
                    }}
                    icon={<Icon aria-hidden="true" />}
                    className={dockButtonClass}
                  >
                    {label} · {shortcutHint}
                  </NavigationMenu.Link>
                </NavigationMenu.Item>
              );
            })}
          </NavigationMenu.List>

          <NavigationMenu.Actions className="pl-1 ml-0.5 border-l border-border-subtle">
            <button
              type="button"
              onClick={togglePinned}
              aria-pressed={pinned}
              aria-label={
                pinned
                  ? isVi
                    ? "Tự động ẩn thanh điều hướng"
                    : "Enable auto-hide navigation dock"
                  : isVi
                    ? "Ghim thanh điều hướng"
                    : "Pin navigation dock"
              }
              title={
                pinned
                  ? isVi
                    ? "Bỏ ghim (Tự động ẩn)"
                    : "Unpin dock (Auto-hide)"
                  : isVi
                    ? "Ghim cố định"
                    : "Pin dock open"
              }
              className={cn(
                "inline-flex size-8 items-center justify-center rounded-[11px] cursor-pointer outline-none select-none",
                "transition-[color,background-color,transform] duration-150 active:scale-95 focus-visible:ring-2 focus-visible:ring-ring",
                pinned
                  ? "bg-primary/15 text-primary hover:bg-primary/20"
                  : "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground",
              )}
            >
              {pinned ? (
                <PinIcon className="size-3.5" aria-hidden="true" />
              ) : (
                <PinOffIcon className="size-3.5 opacity-75" aria-hidden="true" />
              )}
            </button>
          </NavigationMenu.Actions>
        </NavigationMenu>
      </div>
    </div>
  );
}

export { RailNav as FloatingNavDock };

export function MobileBottomNav({ className }: RailNavProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { pathname = "/" } = useLocation();

  return (
    <NavigationMenu
      variant="dock"
      side="top"
      aria-label={isVi ? "Di động" : "Mobile"}
      data-shell-chrome="mobile-nav"
      className={cn(
        "md:hidden w-full shrink-0 border-t border-border-subtle bg-background pb-[env(safe-area-inset-bottom,0px)] select-none z-20",
        className,
      )}
      barClassName="h-10 w-full justify-between gap-0 rounded-none bg-background px-0.5 py-0.5 shadow-none ring-0"
    >
      <NavigationMenu.List className="m-0 p-0 flex-1 min-w-0 justify-around gap-0 overflow-visible">
        {SHELL_HUBS.map((hub) => {
          const Icon = hub.icon;
          const isActive =
            hub.href === "/"
              ? pathname === "/"
              : pathname.startsWith(hub.href);

          return (
            <NavigationMenu.Item key={hub.key} className="flex-1 min-w-0">
              <NavigationMenu.Link
                active={isActive}
                render={<NavAnchor to={hub.href} />}
                icon={<Icon className="size-4 relative z-10" aria-hidden="true" />}
                className={cn(
                  "flex-col w-full min-w-0 h-9 gap-0.5 rounded-sm px-0.5 text-muted-foreground touch-manipulation",
                  "hover:text-foreground data-active:text-primary data-active:font-bold",
                  "data-active:after:top-0 data-active:after:bottom-auto data-active:after:h-0.5 data-active:after:w-6 data-active:after:rounded-none data-active:after:bg-primary",
                  "[&_[data-slot=navigation-menu-label]]:static [&_[data-slot=navigation-menu-label]]:left-auto [&_[data-slot=navigation-menu-label]]:bottom-auto [&_[data-slot=navigation-menu-label]]:translate-x-0 [&_[data-slot=navigation-menu-label]]:translate-y-0 [&_[data-slot=navigation-menu-label]]:opacity-100 [&_[data-slot=navigation-menu-label]]:bg-transparent [&_[data-slot=navigation-menu-label]]:text-inherit [&_[data-slot=navigation-menu-label]]:shadow-none [&_[data-slot=navigation-menu-label]]:p-0 [&_[data-slot=navigation-menu-label]]:text-[10px] [&_[data-slot=navigation-menu-label]]:tracking-tight [&_[data-slot=navigation-menu-label]]:leading-none [&_[data-slot=navigation-menu-label]]:whitespace-nowrap",
                )}
              >
                {isVi ? hub.labelVi : hub.labelEn}
              </NavigationMenu.Link>
            </NavigationMenu.Item>
          );
        })}
      </NavigationMenu.List>
    </NavigationMenu>
  );
}
