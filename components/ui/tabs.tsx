"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { LayoutGroup, motion, useReducedMotion } from "motion/react"
import { Tabs as TabsPrimitive } from "radix-ui"

import { ARC_SPRING } from "@/lib/motion"
import { cn } from "@/lib/utils"

type TabsContextValue = {
  layoutId: string
  value: unknown
  reduced: boolean
}

const TabsContext = React.createContext<TabsContextValue | null>(null)
const TabsListContext = React.createContext<{
  variant: "default" | "line"
}>({ variant: "default" })

function Tabs({
  className,
  orientation = "horizontal",
  value: valueProp,
  defaultValue,
  onValueChange,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  // Mirror of the Radix value so each trigger knows when to host the
  // gliding selection pill (Radix only exposes it as a data attribute).
  const [internalValue, setInternalValue] = React.useState(defaultValue)
  const isControlled = valueProp !== undefined
  const value = isControlled ? valueProp : internalValue
  const groupId = React.useId()
  const reduced = useReducedMotion()

  const handleValueChange = React.useCallback(
    (next: string) => {
      if (!isControlled) setInternalValue(next)
      onValueChange?.(next)
    },
    [isControlled, onValueChange]
  )

  const ctx = React.useMemo<TabsContextValue>(
    () => ({
      layoutId: `tabs-pill${groupId}`,
      value,
      reduced: !!reduced,
    }),
    [groupId, value, reduced]
  )

  return (
    <TabsContext.Provider value={ctx}>
      <LayoutGroup id={groupId}>
        <TabsPrimitive.Root
          {...props}
          data-slot="tabs"
          data-orientation={orientation}
          orientation={orientation}
          value={valueProp}
          defaultValue={defaultValue}
          onValueChange={handleValueChange}
          className={cn(
            "group/tabs flex gap-2 data-[orientation=horizontal]:flex-col",
            className
          )}
        />
      </LayoutGroup>
    </TabsContext.Provider>
  )
}

const tabsListVariants = cva(
  "group/tabs-list inline-flex w-fit items-center justify-center rounded-lg p-[3px] text-muted-foreground group-data-[orientation=horizontal]/tabs:h-9 group-data-[orientation=vertical]/tabs:h-fit group-data-[orientation=vertical]/tabs:flex-col data-[variant=line]:rounded-none",
  {
    variants: {
      variant: {
        default:
          "isolate gap-[2px] border border-border/50 bg-muted/70",
        line: "gap-1 bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function TabsList({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants>) {
  return (
    <TabsListContext.Provider value={{ variant: variant ?? "default" }}>
      <TabsPrimitive.List
        data-slot="tabs-list"
        data-variant={variant ?? "default"}
        className={cn("group/tabs-list", tabsListVariants({ variant }), className)}
        {...props}
      />
    </TabsListContext.Provider>
  )
}

function TabsTrigger({
  className,
  animated = false,
  value,
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger> & {
  animated?: boolean;
}) {
  const tabs = React.useContext(TabsContext)
  const { variant: listVariant } = React.useContext(TabsListContext)
  const isActive =
    tabs != null && value != null && value === tabs.value
  const hasMotionPill = Boolean(
    tabs && listVariant === "default" && !tabs.reduced && tabs.value != null
  )

  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      value={value}
      className={cn(
        "relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-2 py-1 text-sm font-medium whitespace-nowrap text-foreground/60 [transition-property:color] [transition-duration:var(--duration-fast)] [transition-timing-function:var(--ease-standard)] group-data-[orientation=vertical]/tabs:w-full group-data-[orientation=vertical]/tabs:justify-start hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 dark:text-muted-foreground dark:hover:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        "data-[state=active]:text-foreground dark:data-[state=active]:text-foreground",
        listVariant === "default" &&
          !hasMotionPill &&
          "data-[state=active]:bg-background data-[state=active]:shadow-xs dark:data-[state=active]:border-input dark:data-[state=active]:bg-input/30",
        "after:absolute after:bg-foreground after:opacity-0 after:transition-opacity group-data-[orientation=horizontal]/tabs:after:inset-x-0 group-data-[orientation=horizontal]/tabs:after:bottom-[-5px] group-data-[orientation=horizontal]/tabs:after:h-0.5 group-data-[orientation=vertical]/tabs:after:inset-y-0 group-data-[orientation=vertical]/tabs:after:-right-1 group-data-[orientation=vertical]/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-[state=active]:after:opacity-100",
        animated && "transition-transform duration-200 active:scale-[0.98]",
        className
      )}
      {...props}
    >
      {hasMotionPill && isActive && (
        <motion.span
          layoutId={tabs.layoutId}
          initial={false}
          transition={ARC_SPRING.morph}
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit] border border-border/50 bg-background shadow-[var(--shadow-resting)] dark:border-input/40 dark:bg-input/30"
        />
      )}
      {children != null ? (
        <span className="relative z-[1] inline-flex items-center justify-center gap-1.5">
          {children}
        </span>
      ) : (
        children
      )}
    </TabsPrimitive.Trigger>
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn(
        "flex-1 outline-none data-[state=inactive]:hidden data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:zoom-in-98 data-[state=active]:duration-[240ms] data-[state=active]:ease-[var(--ease-standard)]",
        className
      )}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
