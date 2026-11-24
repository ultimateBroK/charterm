"use client";

import { useMemo } from "react";
import { useLocation } from "@tanstack/react-router";
import { HUB_SUBTABS, SHELL_HUBS, isSubtabActive } from "@/lib/shell/nav";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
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
        "rounded-none border-r border-border-subtle bg-background bg-none ring-0 p-1 z-20",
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
                  <NavRail.Sub defaultOpen={false}>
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
