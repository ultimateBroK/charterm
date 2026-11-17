"use client";

import type { ComponentProps } from "react";
import { useLinkProps } from "@tanstack/react-router";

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
  const { "data-status": _status, "aria-current": _autoCurrent, ...rest } =
    linkProps as Record<string, any>;

  return (
    <a {...extraProps} {...rest}>
      {children}
    </a>
  );
}
