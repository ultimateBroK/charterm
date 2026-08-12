"use client";

import Link from "next/link";
import { Flower2Icon, NewspaperIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type SpaceBrandBadgeProps = {
  space: "zen" | "blog";
};

const SPACE_CONFIGS = {
  zen: {
    href: "/zen",
    label: "ZEN",
    icon: Flower2Icon,
    badgeStyle: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 hover:bg-emerald-500/20",
    iconColor: "text-emerald-500 animate-spin-slow",
  },
  blog: {
    href: "/blog",
    label: "BLOG",
    icon: NewspaperIcon,
    badgeStyle: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25 hover:bg-rose-500/20",
    iconColor: "text-rose-500 animate-pulse",
  },
};

export function SpaceBrandBadge({ space }: SpaceBrandBadgeProps) {
  const config = SPACE_CONFIGS[space];
  const Icon = config.icon;

  return (
    <Link
      href={config.href}
      className={cn(
        "inline-flex items-center gap-2 px-3 py-1.5 rounded-full border backdrop-blur-md transition-all duration-300 hover:scale-[1.02] shadow-2xs shrink-0 cursor-pointer",
        config.badgeStyle
      )}
    >
      <Icon className={cn("size-3.5 shrink-0", config.iconColor)} />
      <span className="font-extrabold text-xs tracking-widest uppercase leading-none">
        {config.label}
      </span>
    </Link>
  );
}
