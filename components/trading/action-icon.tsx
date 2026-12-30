"use client";

import { Button, type ButtonProps } from "@/components/panelui/button";
import { Tooltip } from "@/components/panelui/tooltip";
import { cn } from "@/lib/utils";

type ActionIconProps = ButtonProps & {
  label: string;
  hint?: string;
  tone?: "neutral" | "info" | "protect" | "reduce" | "close";
};

const colors = {
  neutral: "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
  info: "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
  protect: "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
  reduce: "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
  close: "text-muted-foreground hover:bg-destructive/12 hover:text-destructive",
};

/** Keep the hit area stationary even when a long localized label is shown. */
export function ActionIcon({ label, hint, tone = "neutral", className, children, ...props }: ActionIconProps) {
  const button = (
    <Button
      size="icon-xs"
      variant="ghost"
      aria-label={label}
      className={cn(
        "size-7 rounded-md disabled:text-muted-foreground pointer-coarse:size-9 [&_svg]:size-3.5",
        colors[tone],
        className,
      )}
      {...props}
    >
      {children}
    </Button>
  );
  return (
    <Tooltip>
      {props.disabled ? (
        <Tooltip.Trigger render={<span className="inline-flex" />} delay={180}>{button}</Tooltip.Trigger>
      ) : (
        <Tooltip.Trigger render={button} delay={180} />
      )}
      <Tooltip.Content variant="outline">
        {label}
        {hint && <span className="block text-micro text-muted-foreground">{hint}</span>}
      </Tooltip.Content>
    </Tooltip>
  );
}
