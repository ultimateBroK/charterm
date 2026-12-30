"use client";

import type { ComponentProps } from "react";
import { useLinkProps, useRouter, type LinkProps } from "@tanstack/react-router";
import { preloadHubRoute } from "@/lib/shell/preload-hub";

type NavAnchorProps = Omit<ComponentProps<"a">, "href"> & {
  to: string;
  transition?: boolean;
  preserveSearch?: boolean;
};

type RouterAnchorProps = ComponentProps<"a"> & {
  "data-status"?: string;
  "aria-current"?: ComponentProps<"a">["aria-current"];
};

function RouterNavAnchor({
  to,
  transition,
  preserveSearch,
  className,
  title,
  children,
  ...extraProps
}: NavAnchorProps) {
  const linkProps = useLinkProps({
    search: preserveSearch ? true : undefined,
    viewTransition: transition && typeof window !== "undefined" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    to: to as NonNullable<LinkProps["to"]>,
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
  } = linkProps as RouterAnchorProps;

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
    const { to, transition: _transition, preserveSearch: _preserveSearch, children, ...rest } = props;
    return (
      <a href={to} {...rest}>
        {children}
      </a>
    );
  }
  return <RouterNavAnchor {...props} />;
}
