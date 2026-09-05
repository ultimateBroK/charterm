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
      "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/25 hover:bg-purple-500/20",
    iconColor: "text-purple-500 animate-spin-slow",
  },
  blog: {
    href: "/knowledge",
    label: "BLOG",
    icon: NewspaperIcon,
    badgeStyle:
      "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25 hover:bg-rose-500/20",
    iconColor: "text-rose-500 animate-pulse",
  },
  academy: {
    href: "/academy",
    label: "ACADEMY",
    icon: GraduationCapIcon,
    badgeStyle:
      "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 hover:bg-emerald-500/20",
    iconColor: "text-emerald-500",
  },
  chat: {
    href: "/chat",
    label: "AI CHAT",
    icon: BotIcon,
    badgeStyle:
      "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25 hover:bg-sky-500/20",
    iconColor: "text-sky-500",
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
