"use client"

import * as React from "react"
import {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

function DropdownMenuHeader({
  className,
  title,
  subtitle,
  avatar,
  badge,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  title?: React.ReactNode
  subtitle?: React.ReactNode
  avatar?: React.ReactNode
  badge?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 px-2.5 py-2 text-xs border-b border-border/50 mb-1 -mx-1.5 -mt-1.5 rounded-t-xl bg-muted/40",
        className
      )}
      {...props}
    >
      {avatar && <div className="shrink-0">{avatar}</div>}
      <div className="flex-1 min-w-0">
        {title && <div className="font-semibold text-foreground truncate">{title}</div>}
        {subtitle && (
          <div className="text-muted-foreground/80 truncate text-[11px] font-normal">
            {subtitle}
          </div>
        )}
        {children}
      </div>
      {badge && <div className="shrink-0">{badge}</div>}
    </div>
  )
}

export {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuHeader,
}
