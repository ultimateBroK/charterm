import { cn } from "@/lib/utils";

/**
 * Static dual-theme backdrop — no WebGL, no continuous animation.
 * Precision Terminal look: whisper-quiet blueprint grid on the graphite/bone
 * canvas plus a restrained accent wash. Chat variant adds a side secondary.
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
      {/* Blueprint grid — chart-paper heritage, 3% hairline */}
      <div className="grid-blueprint absolute inset-0" />
      {/* Top accent wash */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 90% 55% at 50% -12%, var(--glow-primary), transparent 55%)",
        }}
      />
      {/* Side secondary wash — chat variant only */}
      {strong && (
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 50% 70% at 100% 40%, var(--glow-secondary), transparent 50%)",
          }}
        />
      )}
    </div>
  );
}
