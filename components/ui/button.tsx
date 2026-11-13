import * as React from "react";
import { Slot } from "radix-ui";
import {
  Button as PanelButton,
  buttonVariants as panelButtonVariants,
  type ButtonProps as PanelButtonProps,
  type ButtonSize as PanelButtonSize,
  type ButtonVariant as PanelButtonVariant,
} from "@/components/panelui/button";
import { cn } from "@/lib/utils";

type LegacyButtonVariant = PanelButtonVariant | "soft" | "elevated";
type LegacyButtonSize = PanelButtonSize | "default" | "xs" | "icon-xs";

function mapLegacyVariant(variant?: LegacyButtonVariant): {
  variant: PanelButtonVariant;
  extraClass?: string;
} {
  if (variant === "soft") {
    return {
      variant: "secondary",
      extraClass: "bg-primary/10 text-primary border border-primary/15 hover:not-disabled:bg-primary/[0.14]",
    };
  }
  if (variant === "elevated") {
    return {
      variant: "outline",
      extraClass: "bg-card text-card-foreground border-border/60 shadow-xs",
    };
  }
  return { variant: variant ?? "default" };
}

function mapLegacySize(size?: LegacyButtonSize): {
  size: PanelButtonSize;
  extraClass?: string;
} {
  if (size === "default" || size === undefined) return { size: "md" };
  if (size === "xs") return { size: "sm", extraClass: "h-6 gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3" };
  if (size === "icon-xs") return { size: "icon-sm", extraClass: "size-6 [&_svg:not([class*='size-'])]:size-3" };
  return { size };
}

function buttonVariants(options?: {
  variant?: LegacyButtonVariant;
  size?: LegacyButtonSize;
  shape?: "default" | "pill";
  className?: string;
}) {
  const mappedVariant = mapLegacyVariant(options?.variant);
  const mappedSize = mapLegacySize(options?.size);
  return panelButtonVariants({
    variant: mappedVariant.variant,
    size: mappedSize.size,
    shape: options?.shape,
    className: cn(mappedVariant.extraClass, mappedSize.extraClass, options?.className),
  });
}

function Button({
  className,
  variant = "default",
  size = "md",
  shape = "default",
  asChild = false,
  loading = false,
  ...props
}: Omit<PanelButtonProps, "variant" | "size"> & {
  variant?: LegacyButtonVariant;
  size?: LegacyButtonSize;
  asChild?: boolean;
}) {
  const mappedVariant = mapLegacyVariant(variant);
  const mappedSize = mapLegacySize(size);
  const mergedClassName = cn(mappedVariant.extraClass, mappedSize.extraClass, className);

  if (asChild) {
    return (
      <Slot.Root
        data-slot="button"
        data-variant={mappedVariant.variant}
        data-size={mappedSize.size}
        className={panelButtonVariants({
          variant: mappedVariant.variant,
          size: mappedSize.size,
          shape,
          className: mergedClassName,
        })}
        {...(props as React.ComponentProps<typeof Slot.Root>)}
      />
    );
  }

  return (
    <PanelButton
      variant={mappedVariant.variant}
      size={mappedSize.size}
      shape={shape}
      loading={loading}
      className={mergedClassName}
      {...props}
    />
  );
}

export { Button, buttonVariants };
