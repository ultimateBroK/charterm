"use client";

import { useId, type FC } from "react";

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
 * Inline SVG logo — emerald 'C' with animated chart arrow.
 * Rendered as inline SVG so CSS animations work on the arrow.
 * IDs are generated per instance via useId — duplicated gradient/filter IDs
 * resolve to the first DOM occurrence, and when that lives inside a hidden
 * container (e.g. desktop sidebar on mobile) every logo renders invisible.
 */
function LogoIcon({ className }: { className?: string }) {
  const uid = useId();
  const cGradient = `${uid}-c`;
  const bgGradient = `${uid}-bg`;
  const chartGradient = `${uid}-chart`;
  const glow = `${uid}-glow`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      className={cn("size-full", className)}
      aria-hidden
    >
      {/* Background gradient */}
      <defs>
        <linearGradient id={cGradient} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#00f7be" />
          <stop offset="100%" stopColor="#008b6e" />
        </linearGradient>
        <linearGradient id={bgGradient} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10201C" stopOpacity="1" />
          <stop offset="100%" stopColor="#05100D" stopOpacity="1" />
        </linearGradient>
        <linearGradient id={chartGradient} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#00c59c" />
          <stop offset="50%" stopColor="#00e0af" />
          <stop offset="100%" stopColor="#00ffcc" />
        </linearGradient>
        <filter id={glow} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="0.5" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Rounded background */}
      <rect width="32" height="32" rx="8" ry="8" fill={`url(#${bgGradient})`} />

      {/* Stylized 'C' */}
      <path
        d="M 22 12.5 C 22 9.5, 19.5 7.5, 16 7.5 C 12.5 7.5, 10 9.5, 10 12.5 L 10 19.5 C 10 22.5, 12.5 24.5, 16 24.5 C 19.5 24.5, 22 22.5, 22 19.5"
        fill="none"
        stroke={`url(#${cGradient})`}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Chart line */}
      <polyline
        points="13,18 17,17 20,14 24,10 27,7"
        fill="none"
        stroke={`url(#${chartGradient})`}
        strokeWidth="1.12"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter={`url(#${glow})`}
      />

      {/* Animated arrow */}
      <polyline
        points="27,7 25,7 27,7 27,9"
        fill="none"
        stroke="#00ffcc"
        strokeWidth="1.12"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-logo-arrow"
      />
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
