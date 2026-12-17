"use client";

import type { ComponentProps } from "react";
import { useLinkProps, useRouter } from "@tanstack/react-router";
import { preloadHubRoute } from "@/lib/shell/preload-hub";

type NavAnchorProps = Omit<ComponentProps<"a">, "href"> & {
  to: string;
};

function RouterNavAnchor({
  to,
  className,
  title,
  children,
  ...extraProps
}: NavAnchorProps) {
  const linkProps = useLinkProps({
    to: to as any,
    className,
    title,
    activeProps: () => ({}),
    inactiveProps: () => ({}),
  });
  const {
    onClick: extraOnClick,
    onPointerEnter: extraPointerEnter,
    onFocus: extraFocus,
    ...forwardedExtra
  } = extraProps;
  const {
    "data-status": _status,
    "aria-current": _autoCurrent,
    onClick: linkOnClick,
    onPointerEnter: linkPointerEnter,
    onFocus: linkFocus,
    ...rest
  } = linkProps as Record<string, any>;

  return (
    <a
      {...forwardedExtra}
      {...rest}
      onClick={(e) => {
        extraOnClick?.(e);
        if (!e.defaultPrevented) {
          linkOnClick?.(e);
        }
      }}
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

/**
 * TanStack Router anchor adapter for PanelUI navigation primitives (`NavRail.Item`,
 * `NavigationMenu.Link`, `Breadcrumb.Link`). Strips router-injected `aria-current`
 * and `data-status` so the host PanelUI component owns active/current state.
 * Falls back to a standard anchor when rendered outside a `RouterProvider`.
 */
export function NavAnchor(props: NavAnchorProps) {
  const router = useRouter({ warn: false });
  if (!router) {
    const { to, children, ...rest } = props;
    return (
      <a href={to} {...rest}>
        {children}
      </a>
    );
  }
  return <RouterNavAnchor {...props} />;
}
