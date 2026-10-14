import React from "react";
import { Link as TanStackLink } from "@tanstack/react-router";

export interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href?: string;
  to?: string;
  replace?: boolean;
  scroll?: boolean;
  prefetch?: boolean;
  children?: React.ReactNode;
}

export default function Link({
  href,
  to,
  children,
  replace,
  ...props
}: LinkProps) {
  const destination = to || href || "/";
  // External or hash links
  if (destination.startsWith("http") || destination.startsWith("mailto:") || destination.startsWith("tel:")) {
    return (
      <a href={destination} {...props}>
        {children}
      </a>
    );
  }

  return (
    <TanStackLink
      to={destination}
      replace={replace}
      {...(props as any)}
    >
      {children}
    </TanStackLink>
  );
}
