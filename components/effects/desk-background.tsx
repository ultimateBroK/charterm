import { cn } from "@/lib/utils";

/**
 * Static emerald AMOLED backdrop — no WebGL, no continuous animation.
 * True black base keeps OLED pixels off; soft emerald glows for brand tone.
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
      {/* OLED pure black */}
      <div className="absolute inset-0 bg-black" />
      {/* Top emerald wash */}
      <div
        className="absolute inset-0"
        style={{
          background: strong
            ? "radial-gradient(ellipse 90% 55% at 50% -10%, rgba(16,185,129,0.18), transparent 55%)"
            : "radial-gradient(ellipse 85% 50% at 50% -8%, rgba(16,185,129,0.12), transparent 52%)",
        }}
      />
      {/* Side accent */}
      <div
        className="absolute inset-0"
        style={{
          background: strong
            ? "radial-gradient(ellipse 50% 70% at 100% 40%, rgba(52,211,153,0.08), transparent 50%)"
            : "radial-gradient(ellipse 45% 60% at 100% 30%, rgba(52,211,153,0.05), transparent 48%)",
        }}
      />
      {/* Soft vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 80% at 50% 50%, transparent 40%, rgba(0,0,0,0.55) 100%)",
        }}
      />
    </div>
  );
}
