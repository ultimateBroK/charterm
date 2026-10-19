import type { LucideIcon } from "lucide-react";
import { CandlestickChartIcon, ClockIcon, WalletIcon, BotIcon } from "lucide-react";

export type ShellHubKey = "terminal" | "macro" | "portfolio" | "ai";

export type ShellHubItem = {
  key: ShellHubKey;
  href: string;
  labelVi: string;
  labelEn: string;
  icon: LucideIcon;
  badge?: string;
  badgeType?: "live" | "ai";
};

export const SHELL_HUBS: ShellHubItem[] = [
  {
    key: "terminal",
    href: "/",
    labelVi: "Terminal",
    labelEn: "Terminal",
    icon: CandlestickChartIcon,
  },
  {
    key: "macro",
    href: "/macro",
    labelVi: "Macro",
    labelEn: "Macro",
    icon: ClockIcon,
  },
  {
    key: "portfolio",
    href: "/portfolio",
    labelVi: "Portfolio",
    labelEn: "Portfolio",
    icon: WalletIcon,
    badge: "LIVE",
    badgeType: "live",
  },
  {
    key: "ai",
    href: "/chat",
    labelVi: "AI",
    labelEn: "AI",
    icon: BotIcon,
    badge: "AI",
    badgeType: "ai",
  },
];
