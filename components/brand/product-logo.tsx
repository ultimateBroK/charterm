"use client";

import type { FC } from "react";

import { getBrand, type BrandPreset, type LogoMark } from "@/lib/brand";
import { cn } from "@/lib/utils";

type ProductLogoProps = {
  className?: string;
  /** Override brand (default = active env brand) */
  brandId?: string;
  /** Show product name next to mark */
  showName?: boolean;
  /** Mark size classes */
  markClassName?: string;
  /** Name text classes */
  nameClassName?: string;
  /** Icon-only (no name) — good for collapsed sidebar */
  iconOnly?: boolean;
};

function MarkSvg({
  mark,
  monogram,
  className,
}: {
  mark: LogoMark;
  monogram: string;
  className?: string;
}) {
  const common = cn("size-full", className);

  switch (mark) {
    case "candle-bar":
      return (
        <svg viewBox="0 0 24 24" className={common} aria-hidden>
          <rect x="5" y="8" width="3.5" height="10" rx="0.8" fill="currentColor" opacity="0.85" />
          <rect x="10.25" y="4" width="3.5" height="14" rx="0.8" fill="currentColor" />
          <rect x="15.5" y="10" width="3.5" height="8" rx="0.8" fill="currentColor" opacity="0.7" />
          <line x1="6.75" y1="5" x2="6.75" y2="8" stroke="currentColor" strokeWidth="1.2" />
          <line x1="12" y1="2.5" x2="12" y2="4" stroke="currentColor" strokeWidth="1.2" />
          <line x1="17.25" y1="7" x2="17.25" y2="10" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case "monogram":
      return (
        <span
          className={cn(
            "flex size-full items-center justify-center text-[9px] font-bold tracking-tight text-white select-none",
            className,
          )}
          aria-hidden
        >
          {monogram.slice(0, 2)}
        </span>
      );
    case "pulse-ring":
      return (
        <svg viewBox="0 0 24 24" className={common} aria-hidden>
          <circle cx="12" cy="12" r="3" fill="currentColor" />
          <circle
            cx="12"
            cy="12"
            r="6.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            opacity="0.75"
          />
          <circle
            cx="12"
            cy="12"
            r="9.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.1"
            opacity="0.4"
          />
        </svg>
      );
    case "leaf-node":
      return (
        <svg viewBox="0 0 24 24" className={common} aria-hidden>
          <path
            d="M12 3c4.5 1.5 7.5 5 8 10-3.5.5-7 0-9.5-2.5C8 13 5.5 14 3.5 13.5 4 8.5 7.5 4.5 12 3z"
            fill="currentColor"
            opacity="0.95"
          />
          <path
            d="M12 8.5c0 4-1.5 7-4 9.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            opacity="0.55"
          />
        </svg>
      );
    case "vertex":
      return (
        <svg viewBox="0 0 24 24" className={common} aria-hidden>
          <path
            d="M12 3.5 20 12l-8 8.5L4 12 12 3.5z"
            fill="currentColor"
            opacity="0.92"
          />
          <path
            d="M12 8.5 16 12l-4 4.2L8 12l4-3.5z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.1"
            className="text-black/25 dark:text-white/30"
            opacity="0.9"
          />
        </svg>
      );
    case "emerald-tile":
    default:
      return null;
  }
}

function BrandMark({ brand, className }: { brand: BrandPreset; className?: string }) {
  const hasInnerMark = brand.mark !== "emerald-tile";

  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-5 shrink-0 items-center justify-center rounded-md bg-gradient-to-br text-white",
        brand.markFrom,
        brand.markTo,
        className,
      )}
      style={{
        boxShadow: `0 0 12px -2px ${brand.glow}`,
      }}
    >
      {hasInnerMark ? (
        <span className="size-[70%] text-white">
          <MarkSvg mark={brand.mark} monogram={brand.monogram} />
        </span>
      ) : null}
    </span>
  );
}

/**
 * Product mark + optional name. Driven by brand presets (docs/BRAND.md).
 */
export const ProductLogo: FC<ProductLogoProps> = ({
  className,
  brandId,
  showName = true,
  markClassName,
  nameClassName,
  iconOnly = false,
}) => {
  const brand = getBrand(brandId);
  const visibleName = showName && !iconOnly;

  return (
    <div
      className={cn(
        "flex items-center gap-2 text-sm font-medium",
        className,
      )}
    >
      <BrandMark brand={brand} className={markClassName} />
      {visibleName ? (
        <span className={cn("text-foreground/90", nameClassName)}>
          {brand.name}
        </span>
      ) : null}
    </div>
  );
};

export { BrandMark };
