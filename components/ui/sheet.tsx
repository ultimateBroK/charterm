"use client"

import * as React from "react"
import { XIcon } from "lucide-react"
import { Dialog as SheetPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Portal>) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/45 backdrop-blur-[4px] duration-300 ease-out data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
        className
      )}
      {...props}
    />
  )
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  side?: "top" | "right" | "bottom" | "left"
  showCloseButton?: boolean
}) {
  return (
    <SheetPortal forceMount={props.forceMount}>
      <SheetOverlay
        forceMount={props.forceMount}
        className="data-[state=closed]:pointer-events-none data-[state=closed]:hidden"
      />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        className={cn(
          "glass-elevated fixed z-50 flex flex-col gap-4 shadow-[var(--glass-shadow-elevated)] transform-gpu transition-all data-[state=open]:duration-[240ms] data-[state=open]:ease-[var(--ease-standard)] data-[state=closed]:duration-[180ms] data-[state=closed]:ease-[var(--ease-exit)] data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:pointer-events-none",
          side === "right" &&
            "inset-y-0 right-0 m-2 h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-md rounded-2xl border border-border/20 shadow-[var(--glass-shadow-elevated)] data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right data-[state=open]:duration-[240ms] data-[state=closed]:duration-[180ms] sm:w-full sm:max-w-md",
          side === "left" &&
            "inset-y-0 left-0 m-2 h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-xs rounded-2xl border border-border/20 shadow-[var(--glass-shadow-elevated)] data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left data-[state=open]:duration-[240ms] data-[state=closed]:duration-[180ms] sm:w-72",
          side === "top" &&
            "inset-x-0 top-0 h-auto border-b max-md:border-none max-md:m-2 max-md:rounded-3xl data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top data-[state=open]:duration-[240ms] data-[state=closed]:duration-[180ms]",
          side === "bottom" &&
            "inset-x-0 bottom-0 h-auto border-t max-md:border-none max-md:m-2 max-md:rounded-3xl data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom data-[state=open]:duration-[240ms] data-[state=closed]:duration-[180ms]",
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close className="absolute top-4 right-4 rounded-xs opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none data-[state=open]:bg-secondary">
            <XIcon className="size-4" />
            <span className="sr-only">Close</span>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Content>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-1.5 p-4", className)}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4", className)}
      {...props}
    />
  )
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("font-semibold text-foreground", className)}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
