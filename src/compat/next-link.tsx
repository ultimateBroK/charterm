import React from "react";
import { Link as TanStackLink } from "@tanstack/react-router";

export interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href?: string;
  to?: string;
  replace?: boolean;
  scroll?: boolean;
  prefetch?: boolean;
  viewTransition?: boolean;
  children?: React.ReactNode;
}

export default function Link({
  href,
  to,
  children,
  replace,
  viewTransition = true,
  ...props
}: LinkProps) {
  const destination = to || href || "/";
  // External or purely hash/protocol links
  if (
    destination.startsWith("http:") ||
    destination.startsWith("https:") ||
    destination.startsWith("mailto:") ||
    destination.startsWith("tel:") ||
    destination.startsWith("#")
  ) {
    return (
      <a href={destination} {...props}>
        {children}
      </a>
    );
  }

  // Parse path, query, and hash from string destination for TanStack Router
  const [baseWithoutHash, hash] = destination.split("#");
  const [pathname, searchStr] = baseWithoutHash.split("?");

  const search = searchStr
    ? Object.fromEntries(new URLSearchParams(searchStr).entries())
    : undefined;

  return (
    <TanStackLink
      to={(pathname || "/") as any}
      search={search as any}
      hash={hash}
      replace={replace}
      viewTransition={viewTransition}
      {...(props as any)}
    >
      {children}
    </TanStackLink>
  );
}
