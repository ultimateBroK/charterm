"use client";

import type { FC } from "react";

import { getBrand, type BrandPreset } from "@/lib/brand";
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

/**
 * Pure flat geometric "Stepped C" mark (Concept 01 — monochrome white on #000000 obsidian).
 * Mirrors `scripts/generate-brand-icons.ts` so favicons, PWA icons, README, and in-app chrome
 * share identical geometry with zero gradients or glow filters.
 */
export const STEPPED_C_PATH =
  "M 11.8 6.5 H 20.2 A 1.6 1.6 0 0 1 21.8 8.1 V 9.4 A 1.0 1.0 0 0 0 22.8 10.4 H 24.0 A 1.5 1.5 0 0 1 25.5 11.9 V 13.8 H 21.3 V 11.6 A 0.8 0.8 0 0 0 20.5 10.8 H 11.8 A 0.8 0.8 0 0 0 11.0 11.6 V 20.4 A 0.8 0.8 0 0 0 11.8 21.2 H 20.5 A 0.8 0.8 0 0 0 21.3 20.4 V 18.2 H 25.5 V 20.1 A 1.5 1.5 0 0 1 24.0 21.6 H 22.8 A 1.0 1.0 0 0 0 21.8 22.6 V 23.9 A 1.6 1.6 0 0 1 20.2 25.5 H 11.8 A 1.6 1.6 0 0 1 10.2 23.9 V 22.6 A 1.0 1.0 0 0 0 9.2 21.6 H 8.0 A 1.5 1.5 0 0 1 6.5 20.1 V 11.9 A 1.5 1.5 0 0 1 8.0 10.4 H 9.2 A 1.0 1.0 0 0 0 10.2 9.4 V 8.1 A 1.6 1.6 0 0 1 11.8 6.5 Z";

function LogoIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      className={cn("size-full rounded-[25%]", className)}
      aria-hidden
    >
      {/* Pure obsidian app-icon tile (rx=8 / 25% radius) */}
      <rect width="32" height="32" rx="8" ry="8" fill="#000000" />
      {/* Inset hairline keeps the #000000 tile legible on AMOLED dark chrome without halos on light paper */}
      <rect
        x="0.5"
        y="0.5"
        width="31"
        height="31"
        rx="7.5"
        ry="7.5"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.14"
        strokeWidth="1"
      />
      {/* Flat monochrome Stepped C mark */}
      <path d={STEPPED_C_PATH} fill="#ffffff" />
    </svg>
  );
}

function BrandMark({
  brand,
  className,
}: {
  brand: BrandPreset;
  className?: string;
}) {
  return (
    <LogoIcon
      aria-label={brand.name}
      className={cn("size-8 shrink-0", className)}
    />
  );
}

/**
 * Product mark + optional name. Driven by brand presets (docs/3-operations/branding-packaging.md).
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
