import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full border border-transparent px-2.5 py-0.5 text-xs font-medium whitespace-nowrap [transition-property:color,background-color,border-color] [transition-duration:var(--duration-fast)] [transition-timing-function:var(--ease-standard)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:border-destructive [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a&]:hover:bg-primary/90 shadow-xs",
        secondary:
          "bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90",
        destructive:
          "bg-destructive/15 text-destructive border-destructive/25 dark:bg-destructive/25 dark:text-bear [a&]:hover:bg-destructive/20",
        outline:
          "border-border/70 text-foreground bg-background/60 backdrop-blur-xs [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        soft: "bg-primary/10 text-primary border-primary/20 hover:bg-primary/15",
        subtle: "bg-muted/70 text-muted-foreground border-border/50",
        ghost: "[a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        link: "text-primary underline-offset-4 [a&]:hover:underline",
        bull: "bg-bull/15 text-bull border-bull/25 dark:bg-bull/20",
        bear: "bg-bear/15 text-bear border-bear/25 dark:bg-bear/20",
        warn: "bg-warn/15 text-warn border-warn/25 dark:bg-warn/20",
        info: "bg-info/15 text-info border-info/25 dark:bg-info/20",
        success: "bg-bull/15 text-bull border-bull/25 dark:bg-bull/20",
        running: "bg-primary/10 text-primary border-primary/20 animate-pulse",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  dot = false,
  dotClassName,
  asChild = false,
  children,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    asChild?: boolean
    dot?: boolean
    dotClassName?: string
  }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    >
      {dot ? (
        <span
          className={cn(
            "size-1.5 shrink-0 rounded-full bg-current opacity-80",
            dotClassName
          )}
          aria-hidden
        />
      ) : null}
      {children}
    </Comp>
  )
}

export { Badge, badgeVariants }

