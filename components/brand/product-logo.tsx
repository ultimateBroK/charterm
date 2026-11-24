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
  const borderGradient = `${uid}-border`;
  const chartGradient = `${uid}-chart`;
  const glow = `${uid}-glow`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      className={cn("size-full rounded-[25%]", className)}
      aria-hidden
    >
      {/* Background gradient */}
      <defs>
        <linearGradient id={cGradient} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#00f7be" />
          <stop offset="100%" stopColor="#008b6e" />
        </linearGradient>
        <linearGradient id={bgGradient} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0a241f" stopOpacity="1" />
          <stop offset="100%" stopColor="#03120f" stopOpacity="1" />
        </linearGradient>
        <linearGradient id={borderGradient} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#00f7be" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#008b6e" stopOpacity="0.18" />
        </linearGradient>
        <linearGradient id={chartGradient} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#00c59c" />
          <stop offset="50%" stopColor="#00e0af" />
          <stop offset="100%" stopColor="#00ffcc" />
        </linearGradient>
        <filter id={glow} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.65" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* App-icon rounded square (rx=8 / 25% radius) */}
      <rect
        x="0.4"
        y="0.4"
        width="31.2"
        height="31.2"
        rx="8"
        ry="8"
        fill={`url(#${bgGradient})`}
        stroke={`url(#${borderGradient})`}
        strokeWidth="0.8"
      />

      {/* Stylized 'C' mark with glowing ascending chart arrow */}
      <g transform="translate(16, 16) scale(0.78) translate(-16, -16)">
        <path
          d="M 22 12.5 C 22 9.5, 19.5 7.5, 16 7.5 C 12.5 7.5, 10 9.5, 10 12.5 L 10 19.5 C 10 22.5, 12.5 24.5, 16 24.5 C 19.5 24.5, 22 22.5, 22 19.5"
          fill="none"
          stroke={`url(#${cGradient})`}
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points="13,18 17,17 20,14 24,10 27,7"
          fill="none"
          stroke={`url(#${chartGradient})`}
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={`url(#${glow})`}
        />
        <polyline
          points="27,7 25,7 27,7 27,9"
          fill="none"
          stroke="#00ffcc"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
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
