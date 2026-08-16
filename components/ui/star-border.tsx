"use client";

import React from "react";
import { cn } from "@/lib/utils";

type StarBorderProps<T extends React.ElementType> = {
  as?: T;
  className?: string;
  children?: React.ReactNode;
  color?: string;
  speed?: string;
  thickness?: number;
} & React.ComponentPropsWithoutRef<T>;

export function StarBorder<T extends React.ElementType = "div">({
  as,
  className,
  color = "white",
  speed = "6s",
  thickness = 1,
  children,
  ...rest
}: StarBorderProps<T>) {
  const Component = as || "div";

  return (
    <Component
      className={cn(
        "relative block overflow-hidden rounded-2xl",
        className
      )}
      style={{
        padding: `${thickness}px`,
        ...rest.style,
      }}
      {...rest}
    >
      <div
        className="pointer-events-none absolute -bottom-[12px] -right-[250%] z-0 h-[50%] w-[300%] rounded-full opacity-80 animate-star-movement-bottom"
        style={{
          background: `radial-gradient(circle, ${color}, transparent 10%)`,
          animationDuration: speed,
        }}
      />
      <div
        className="pointer-events-none absolute -top-[12px] -left-[250%] z-0 h-[50%] w-[300%] rounded-full opacity-80 animate-star-movement-top"
        style={{
          background: `radial-gradient(circle, ${color}, transparent 10%)`,
          animationDuration: speed,
        }}
      />
      <div className="relative z-1 h-full w-full rounded-[calc(1rem-1px)]">
        {children}
      </div>
    </Component>
  );
}

export default StarBorder;
