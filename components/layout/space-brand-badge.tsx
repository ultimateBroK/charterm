"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { BotIcon, Flower2Icon, GraduationCapIcon, NewspaperIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type SpaceKey = "zen" | "blog" | "academy" | "chat";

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
  zen: {
    href: "/zen",
    label: "ZEN",
    icon: Flower2Icon,
    badgeStyle:
      "bg-info/10 text-info dark:text-info border-info/25 hover:bg-info/20",
    iconColor: "text-info animate-spin-slow",
  },
  blog: {
    href: "/knowledge",
    label: "BLOG",
    icon: NewspaperIcon,
    badgeStyle:
      "bg-bear/10 text-bear dark:text-bear border-bear/25 hover:bg-bear/20",
    iconColor: "text-bear animate-pulse",
  },
  academy: {
    href: "/academy",
    label: "ACADEMY",
    icon: GraduationCapIcon,
    badgeStyle:
      "bg-bull/10 text-bull dark:text-bull border-bull/25 hover:bg-bull/20",
    iconColor: "text-bull",
  },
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
