import { cn } from "@/lib/utils";

/**
 * Static dual-theme backdrop — no WebGL, no continuous animation.
 * Dark: true black + soft mint glows. Light: cool paper wash.
 */
export function DeskBackground({
  className,
  variant = "desk",
}: {
  className?: string;
  /** chat gets a slightly stronger corner glow */
  variant?: "desk" | "chat";
}) {
  const strong = variant === "chat";

  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 z-0 overflow-hidden",
        className,
      )}
    >
      {/* Base — pure black in dark; inherits light canvas from parent otherwise */}
      <div className="absolute inset-0 bg-background dark:bg-black" />
      {/* Top brand wash — only rendered for chat variant if enabled */}
      {strong && (
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 90% 55% at 50% -10%, var(--glow-primary), transparent 55%)",
          }}
        />
      )}
      {/* Side accent */}
      {strong && (
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 50% 70% at 100% 40%, var(--glow-secondary), transparent 50%)",
          }}
        />
      )}
      {/* Soft vignette (dark only) */}
      <div
        className="absolute inset-0 hidden dark:block"
        style={{
          background:
            "radial-gradient(ellipse 80% 80% at 50% 50%, transparent 40%, rgba(0,0,0,0.55) 100%)",
        }}
      />
    </div>
  );
}
