"use client";

import type { ComponentProps } from "react";
import { useLinkProps } from "@tanstack/react-router";
import { preloadHubRoute } from "@/lib/shell/preload-hub";

/**
 * TanStack Router anchor adapter for PanelUI navigation primitives (`NavRail.Item`,
 * `NavigationMenu.Link`, `Breadcrumb.Link`). Strips router-injected `aria-current`
 * and `data-status` so the host PanelUI component owns active/current state.
 */
export function NavAnchor({
  to,
  className,
  title,
  children,
  ...extraProps
}: Omit<ComponentProps<"a">, "href"> & {
  to: string;
}) {
  const linkProps = useLinkProps({
    to: to as any,
    className,
    title,
    activeProps: () => ({}),
    inactiveProps: () => ({}),
  });
  const {
    onPointerEnter: extraPointerEnter,
    onFocus: extraFocus,
    ...forwardedExtra
  } = extraProps;
  const {
    "data-status": _status,
    "aria-current": _autoCurrent,
    onPointerEnter: linkPointerEnter,
    onFocus: linkFocus,
    ...rest
  } = linkProps as Record<string, any>;

  return (
    <a
      {...forwardedExtra}
      {...rest}
      onPointerEnter={(e) => {
        preloadHubRoute(to);
        extraPointerEnter?.(e);
        linkPointerEnter?.(e);
      }}
      onFocus={(e) => {
        preloadHubRoute(to);
        extraFocus?.(e);
        linkFocus?.(e);
      }}
    >
      {children}
    </a>
  );
}
