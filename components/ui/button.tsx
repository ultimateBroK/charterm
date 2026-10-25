import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap outline-none [transition-property:color,background-color,border-color,box-shadow,opacity] [transition-duration:var(--duration-fast)] [transition-timing-function:var(--ease-standard)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.97] active:transition-transform active:duration-75 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-xs hover:opacity-90 hover:shadow-[var(--shadow-resting)] active:bg-primary/95",
        destructive:
          "bg-destructive text-white hover:opacity-90 focus-visible:outline-destructive dark:bg-destructive/60",
        outline:
          "border border-border/80 bg-background/80 shadow-xs hover:bg-muted/60 dark:border-input dark:bg-input/30 dark:hover:bg-input/40 disabled:pointer-events-none disabled:opacity-100 disabled:bg-muted/50 disabled:text-muted-foreground disabled:border-border/60 disabled:shadow-none dark:disabled:bg-input/20",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-muted/80 disabled:pointer-events-none disabled:opacity-100 disabled:bg-muted/50 disabled:text-muted-foreground",
        ghost:
          "hover:bg-muted/70 hover:text-foreground dark:hover:bg-muted/50 disabled:opacity-100 disabled:text-muted-foreground",
        soft: "bg-primary/10 text-primary border border-primary/15 hover:bg-primary/[0.14] disabled:pointer-events-none disabled:opacity-100 disabled:border-primary/10 disabled:bg-primary/5 disabled:text-primary/40",
        elevated:
          "bg-card text-card-foreground border border-border/60 shadow-xs hover:border-border hover:shadow-[var(--shadow-resting)] disabled:pointer-events-none disabled:opacity-100 disabled:text-muted-foreground disabled:shadow-none",
        link: "text-primary underline-offset-4 hover:underline active:scale-100",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3 active:scale-[0.96]",
        sm: "h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5 text-xs active:scale-[0.96]",
        lg: "h-10 rounded-xl px-6 has-[>svg]:px-4 text-base active:scale-[0.985]",
        icon: "size-9 rounded-lg active:scale-[0.94]",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3 active:scale-[0.94]",
        "icon-sm": "size-8 rounded-lg active:scale-[0.94]",
        "icon-lg": "size-10 rounded-xl active:scale-[0.94]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)


function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  loading = false,
  disabled,
  onClick,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    loading?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  const handleClick = React.useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      if (loading) {
        event.preventDefault()
        return
      }
      onClick?.(event)
    },
    [loading, onClick]
  )

  return (
    <Comp
      {...props}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      disabled={disabled}
      onClick={handleClick}
      className={cn(buttonVariants({ variant, size, className }))}
    >
      {asChild ? (
        children
      ) : loading ? (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 grid place-items-center"
          >
            <span className="size-4 animate-spin rounded-full border-[1.5px] border-current border-r-transparent [animation-duration:0.7s]" />
          </span>
          <span className="invisible select-none inline-flex items-center gap-2">
            {children}
          </span>
        </>
      ) : (
        children
      )}
    </Comp>
  )
}

export { Button, buttonVariants }
