"use client";

import { useMemo } from "react";
import { useLocation } from "@tanstack/react-router";
import { Settings2Icon } from "lucide-react";
import { HUB_SUBTABS, SHELL_HUBS, isSubtabActive } from "@/lib/shell/nav";
import { useMt5Connection } from "@/lib/mt5/use-mt5-connection";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { NavRail } from "@/components/panelui/nav-rail";
import { NavigationMenu } from "@/components/panelui/navigation-menu";
import { NavAnchor } from "./nav-anchor";

type RailNavProps = {
  onOpenSettings?: () => void;
  className?: string;
};

export function RailNav({ className }: RailNavProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { pathname = "/", searchStr = "" } = useLocation();
  const currentTab = useMemo(
    () => new URLSearchParams(searchStr).get("tab"),
    [searchStr],
  );

  return (
    <NavRail
      aria-label={isVi ? "Chính" : "Primary"}
      collapsible="icon"
      variant="tonal"
      collapsedWidth="2.75rem"
      expandedWidth="13.5rem"
      className={cn(
        "rounded-none border-r border-border/60 bg-background bg-none ring-0 p-1 z-20",
        className,
      )}
    >
      <NavRail.Content className="gap-1">
        <NavRail.Group label={isVi ? "Phân hệ" : "Workspace"}>
          {SHELL_HUBS.map((hub) => {
            const Icon = hub.icon;
            const label = isVi ? hub.labelVi : hub.labelEn;
            const isHubMatch =
              hub.href === "/"
                ? pathname === "/"
                : pathname.startsWith(hub.href);
            const subtabs = HUB_SUBTABS[hub.href] ?? [];
            const hasSub = subtabs.length > 1;

            if (hasSub) {
              return (
                <NavRail.Item
                  key={hub.key}
                  href={hub.href}
                  active={false}
                  icon={<Icon aria-hidden="true" />}
                  label={label}
                  render={<NavAnchor to={hub.href} />}
                  className="h-9 group-data-[collapsed]/nav-rail:px-0"
                >
                  {label}
                  <NavRail.Sub defaultOpen={isHubMatch}>
                    {subtabs.map((tab) => (
                      <NavRail.Item
                        key={tab.id}
                        href={tab.href}
                        active={isHubMatch && isSubtabActive(pathname, currentTab, tab)}
                        render={<NavAnchor to={tab.href} />}
                      >
                        {isVi ? tab.labelVi : tab.labelEn}
                      </NavRail.Item>
                    ))}
                  </NavRail.Sub>
                </NavRail.Item>
              );
            }

            return (
              <NavRail.Item
                key={hub.key}
                href={hub.href}
                active={isHubMatch}
                icon={<Icon aria-hidden="true" />}
                label={label}
                render={<NavAnchor to={hub.href} />}
                className="h-9 group-data-[collapsed]/nav-rail:px-0"
              >
                {label}
              </NavRail.Item>
            );
          })}
        </NavRail.Group>
      </NavRail.Content>

      <NavRail.Footer className="bg-background bg-none pt-1 flex-row justify-end group-data-[collapsed]/nav-rail:justify-center">
        <NavRail.Trigger
          expandLabel={isVi ? "Mở rộng thanh điều hướng" : "Expand navigation"}
          collapseLabel={isVi ? "Thu gọn thanh điều hướng" : "Collapse navigation"}
          className="size-8 rounded-lg"
        />
      </NavRail.Footer>

      <NavRail.Rail
        label={isVi ? "Đóng/mở thanh điều hướng" : "Toggle navigation"}
      />
    </NavRail>
  );
}

export function MobileBottomNav({ onOpenSettings, className }: RailNavProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { pathname = "/" } = useLocation();
  const { isConnected } = useMt5Connection();

  return (
    <NavigationMenu
      variant="dock"
      side="top"
      aria-label={isVi ? "Di động" : "Mobile"}
      data-shell-chrome="mobile-nav"
      className={cn(
        "md:hidden w-full shrink-0 border-t border-border/60 bg-background pb-[env(safe-area-inset-bottom,0px)] select-none z-20",
        className,
      )}
      barClassName="h-12 w-full justify-around gap-0.5 rounded-none bg-background px-1 py-0.5 shadow-none ring-0"
    >
      <NavigationMenu.List className="m-0 p-0 w-full justify-around gap-0.5">
        {SHELL_HUBS.map((hub) => {
          const Icon = hub.icon;
          const isActive =
            hub.href === "/"
              ? pathname === "/"
              : pathname.startsWith(hub.href);

          return (
            <NavigationMenu.Item key={hub.key} className="flex-1 min-w-11">
              <NavigationMenu.Link
                active={isActive}
                render={<NavAnchor to={hub.href} />}
                icon={<Icon className="size-4 relative z-10" aria-hidden="true" />}
                className={cn(
                  "flex-col w-full min-w-11 h-11 gap-0.5 rounded-sm px-1 text-muted-foreground touch-manipulation",
                  "hover:text-foreground data-active:text-primary data-active:font-bold",
                  "data-active:after:top-0 data-active:after:bottom-auto data-active:after:h-0.5 data-active:after:w-6 data-active:after:rounded-none data-active:after:bg-primary",
                  "[&_[data-slot=navigation-menu-label]]:static [&_[data-slot=navigation-menu-label]]:translate-x-0 [&_[data-slot=navigation-menu-label]]:translate-y-0 [&_[data-slot=navigation-menu-label]]:opacity-100 [&_[data-slot=navigation-menu-label]]:bg-transparent [&_[data-slot=navigation-menu-label]]:text-inherit [&_[data-slot=navigation-menu-label]]:shadow-none [&_[data-slot=navigation-menu-label]]:p-0 [&_[data-slot=navigation-menu-label]]:text-[10px] [&_[data-slot=navigation-menu-label]]:tracking-tight [&_[data-slot=navigation-menu-label]]:leading-none [&_[data-slot=navigation-menu-label]]:max-w-full [&_[data-slot=navigation-menu-label]]:truncate",
                )}
              >
                {isVi ? hub.labelVi : hub.labelEn}
              </NavigationMenu.Link>
            </NavigationMenu.Item>
          );
        })}
      </NavigationMenu.List>

      {/* Settings Action Button */}
      <NavigationMenu.Actions className="flex-1 min-w-11 justify-center">
        <Button
          variant="ghost"
          size="sm"
          onClick={onOpenSettings}
          title={isVi ? "Cài đặt hệ thống" : "System Settings"}
          aria-label={isVi ? "Cài đặt hệ thống" : "System Settings"}
          className="flex-col w-full min-w-11 h-11 gap-0.5 px-0 touch-manipulation text-muted-foreground hover:not-disabled:bg-transparent"
        >
          <div className="relative">
            <Settings2Icon className="w-4 h-4" aria-hidden="true" />
            <span
              aria-hidden="true"
              className={cn(
                "absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full",
                isConnected ? "bg-bull" : "bg-bear",
              )}
            />
          </div>
          <span
            data-mobile-nav-label="true"
            className="text-[10px] font-normal tracking-tight leading-none"
          >
            {isVi ? "Cài đặt" : "Settings"}
          </span>
        </Button>
      </NavigationMenu.Actions>
    </NavigationMenu>
  );
}
