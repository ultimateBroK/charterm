import type { ReactNode } from "react";
import { Frame } from "@/components/panelui/frame";
import { cn } from "@/lib/utils";

export function DeskCard({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
  flush,
  interactive = false,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Tighter chrome for overview density */
  flush?: boolean;
  /** Kept so older call sites still compile. Surfaces are flat. */
  variant?: "glass" | "elevated" | "solid";
  /** Border brightens on hover. The card does not lift. */
  interactive?: boolean;
}) {
  return (
    <Frame
      variant={flush ? "band" : "default"}
      render={<section />}
      className={cn(
        "rounded-2xl",
        interactive && "transition-colors duration-150 hover:border-primary/40",
        className,
      )}
    >
      {(title || description || action) && (
        <Frame.Header
          className={cn(
            flush ? "px-3 py-2 sm:px-3.5" : "px-3.5 pt-2.5 pb-2.5 sm:px-4",
          )}
        >
          {title ? (
            <Frame.Title className="text-[13px] font-semibold tracking-tight text-foreground">
              {title}
            </Frame.Title>
          ) : null}
          {description ? (
            <Frame.Description className="text-[11px] leading-snug sm:truncate">
              {description}
            </Frame.Description>
          ) : null}
          {action ? (
            <Frame.Action className="min-w-0 shrink sm:max-w-[min(100%,46rem)] sm:justify-end">
              {action}
            </Frame.Action>
          ) : null}
        </Frame.Header>
      )}
      <Frame.Panel
        className={cn(
          "divide-y-0",
          flush ? "rounded-xl p-2.5 sm:p-3" : "rounded-t-2xl p-3 sm:p-4",
          bodyClassName,
        )}
      >
        {children}
      </Frame.Panel>
    </Frame>
  );
}
