import type { LucideIcon } from "lucide-react";
import { BookOpenCheckIcon, BookOpenIcon, BotIcon, CandlestickChartIcon, ClockIcon, CpuIcon, WalletIcon } from "lucide-react";

export type ShellHubKey = "terminal" | "macro" | "portfolio" | "playbook" | "algo" | "ai" | "blog";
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
  },
  {
    key: "playbook",
    href: "/playbook",
    labelVi: "Playbook",
    labelEn: "Playbook",
    icon: BookOpenCheckIcon,
  },
  {
    key: "algo",
    href: "/algo",
    labelVi: "Algo Lab",
    labelEn: "Algo Lab",
    icon: CpuIcon,
  },
  {
    key: "ai",
    href: "/chat",
    labelVi: "AI",
    labelEn: "AI",
    icon: BotIcon,
  },
  {
    key: "blog",
    href: "/blog",
    labelVi: "Blog",
    labelEn: "Blog",
    icon: BookOpenIcon,
  },
];

export type SubtabItem = {
  id: string;
  href: string;
  labelVi: string;
  labelEn: string;
  shortLabelVi?: string;
  shortLabelEn?: string;
};

export const HUB_SUBTABS: Record<string, SubtabItem[]> = {
  "/": [
    { id: "terminal", href: "/", labelVi: "Terminal", labelEn: "Terminal" },
  ],
  "/playbook": [
    { id: "funnel", href: "/playbook", labelVi: "8 Bước Thực Chiến", labelEn: "8-Step PA Funnel", shortLabelVi: "8 Bước", shortLabelEn: "Funnel" },
    { id: "pretrade", href: "/playbook?tab=pretrade", labelVi: "Cổng Vào Lệnh", labelEn: "Pre-Trade Gate", shortLabelVi: "Vào Lệnh", shortLabelEn: "Pre-Trade" },
    { id: "live", href: "/playbook?tab=live", labelVi: "Tín Hiệu Live", labelEn: "Live Signals", shortLabelVi: "Live", shortLabelEn: "Live" },
    { id: "backtest", href: "/playbook?tab=backtest", labelVi: "Backtest 100 Lệnh", labelEn: "100-Trade Backtest", shortLabelVi: "Backtest", shortLabelEn: "Backtest" },
  ],
  "/algo": [
    { id: "discover", href: "/algo", labelVi: "Tìm Chiến Thuật", labelEn: "Auto-Discovery", shortLabelVi: "Tìm Rule", shortLabelEn: "Discover" },
    { id: "builder", href: "/algo?tab=builder", labelVi: "Xây & Backtest", labelEn: "Builder & Backtest", shortLabelVi: "Builder", shortLabelEn: "Builder" },
    { id: "library", href: "/algo?tab=library", labelVi: "Thư Viện & Ghim", labelEn: "Library & Deploy", shortLabelVi: "Thư Viện", shortLabelEn: "Library" },
  ],
  "/macro": [
    { id: "sessions", href: "/macro", labelVi: "Phiên ICT", labelEn: "ICT Sessions", shortLabelVi: "Phiên", shortLabelEn: "Sessions" },
    { id: "calendar", href: "/macro?tab=calendar", labelVi: "Lịch Tin Đỏ", labelEn: "Economic Calendar", shortLabelVi: "Tin Đỏ", shortLabelEn: "Calendar" },
    { id: "correlation", href: "/macro?tab=correlation", labelVi: "Tương Quan", labelEn: "Correlation", shortLabelVi: "Tương Quan", shortLabelEn: "Corr" },
  ],
  "/portfolio": [
    { id: "mt5", href: "/portfolio", labelVi: "MT5 Live", labelEn: "MT5 Live", shortLabelVi: "MT5", shortLabelEn: "MT5" },
    { id: "propr", href: "/portfolio?tab=propr", labelVi: "Propr Live", labelEn: "Propr Live", shortLabelVi: "Propr", shortLabelEn: "Propr" },
    { id: "gate", href: "/portfolio?tab=gate", labelVi: "Gate Tài Chính", labelEn: "Gate Finance", shortLabelVi: "Gate", shortLabelEn: "Gate" },
    { id: "backtest", href: "/portfolio?tab=backtest", labelVi: "Nhật Ký Giao Dịch", labelEn: "Trade Journal", shortLabelVi: "Nhật Ký", shortLabelEn: "Journal" },
    { id: "shadow", href: "/portfolio?tab=shadow", labelVi: "Shadow & Tâm Lý", labelEn: "Shadow & Biases", shortLabelVi: "Shadow", shortLabelEn: "Shadow" },
  ],
  "/chat": [
    { id: "chat", href: "/chat", labelVi: "AI Copilot", labelEn: "AI Copilot" },
  ],
  "/blog": [
    { id: "blog", href: "/blog", labelVi: "Khảo Cứu & Blog", labelEn: "Research Blog" },
  ],
};

export function isSubtabActive(
  pathname: string,
  currentTab: string | null,
  tabItem: { id: string; href: string },
): boolean {
  if (pathname === "/") return tabItem.href === "/";
  if (pathname === "/macro") {
    if (tabItem.id === "sessions") return !currentTab || currentTab === "sessions";
    if (tabItem.id === "calendar") return currentTab === "calendar" || currentTab === "events";
    if (tabItem.id === "correlation") return currentTab === "correlation" || currentTab === "matrix";
    return currentTab === tabItem.id;
  }
  if (pathname === "/portfolio") {
    if (tabItem.id === "mt5") return !currentTab || currentTab === "mt5";
    if (tabItem.id === "backtest") {
      return currentTab === "backtest" || currentTab === "quant" || currentTab === "journal";
    }
    return currentTab === tabItem.id;
  }
  if (pathname === "/playbook") {
    if (tabItem.id === "funnel") return !currentTab || currentTab === "funnel";
    if (tabItem.id === "pretrade") {
      return currentTab === "pretrade" || currentTab === "scorecard" || currentTab === "sizing";
    }
    if (tabItem.id === "backtest") return currentTab === "backtest" || currentTab === "audit";
    return currentTab === tabItem.id;
  }
  if (pathname === "/algo") {
    if (tabItem.id === "discover") return !currentTab || currentTab === "discover";
    return currentTab === tabItem.id;
  }
  return pathname.startsWith(tabItem.href);
}
