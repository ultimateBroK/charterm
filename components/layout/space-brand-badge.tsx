"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { BotIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type SpaceKey = "chat";

type SpaceBrandBadgeProps = {
  space: SpaceKey;
  className?: string;
};

const SPACE_CONFIGS: Record<
  SpaceKey,
  {
    href: string;
    label: string;
    icon: LucideIcon;
    badgeStyle: string;
    iconColor: string;
  }
> = {
  chat: {
    href: "/chat",
    label: "AI CHAT",
    icon: BotIcon,
    badgeStyle:
      "bg-info/10 text-info dark:text-info border-info/25 hover:bg-info/20",
    iconColor: "text-info",
  },
};

export function SpaceBrandBadge({ space, className }: SpaceBrandBadgeProps) {
  const config = SPACE_CONFIGS[space];
  const Icon = config.icon;

  return (
    <Link
      href={config.href}
      className={cn(
        "inline-flex items-center gap-2 px-3 py-1.5 rounded-full border backdrop-blur-md transition-all duration-300 hover:scale-[1.02] shadow-2xs shrink-0 cursor-pointer",
        config.badgeStyle,
        className
      )}
    >
      <Icon className={cn("size-3.5 shrink-0", config.iconColor)} />
      <span className="font-extrabold text-xs tracking-widest uppercase leading-none">
        {config.label}
      </span>
    </Link>
  );
}
