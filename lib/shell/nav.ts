import type { LucideIcon } from "lucide-react";
import {
  BookOpenIcon,
  BotIcon,
  CandlestickChartIcon,
  ClockIcon,
  WalletIcon,
} from "lucide-react";

export type ShellHubKey = "terminal" | "macro" | "portfolio" | "ai" | "blog";
export type ShellHubHref = "/" | "/macro" | "/portfolio" | "/chat" | "/blog";
export type ShellHubItem = {
  key: ShellHubKey;
  href: ShellHubHref;
  labelVi: string;
  labelEn: string;
  mobileLabelVi?: string;
  mobileLabelEn?: string;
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
    mobileLabelVi: "Ví",
    mobileLabelEn: "Wallet",
    icon: WalletIcon,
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
  "/macro": [
    { id: "sessions", href: "/macro", labelVi: "Phiên Giao Dịch", labelEn: "Sessions", shortLabelVi: "Phiên", shortLabelEn: "Sessions" },
    { id: "calendar", href: "/macro?tab=calendar", labelVi: "Lịch Tin Đỏ", labelEn: "Economic Calendar", shortLabelVi: "Tin Đỏ", shortLabelEn: "Calendar" },
    { id: "correlation", href: "/macro?tab=correlation", labelVi: "Tương Quan", labelEn: "Correlation", shortLabelVi: "Tương Quan", shortLabelEn: "Corr" },
  ],
  "/portfolio": [
    { id: "mt5", href: "/portfolio", labelVi: "Tài Khoản Live", labelEn: "Live Account", shortLabelVi: "Live", shortLabelEn: "Live" },
    { id: "backtest", href: "/portfolio?tab=backtest", labelVi: "Nhật Ký Giao Dịch", labelEn: "Trade Journal", shortLabelVi: "Nhật Ký", shortLabelEn: "Journal" },
    { id: "shadow", href: "/portfolio?tab=shadow", labelVi: "Shadow & Tâm Lý", labelEn: "Shadow & Biases", shortLabelVi: "Shadow", shortLabelEn: "Shadow" },
    { id: "gate", href: "/portfolio?tab=gate", labelVi: "Gate Tài Chính", labelEn: "Gate Finance", shortLabelVi: "Gate", shortLabelEn: "Gate" },
  ],
  "/chat": [
    { id: "chat", href: "/chat", labelVi: "AI Copilot", labelEn: "AI Copilot" },
  ],
  "/blog": [
    { id: "blog", href: "/blog", labelVi: "Khảo Cứu & Blog", labelEn: "Research Blog" },
  ],
};

export function resolveDemoAwareHref(href: string, isDemo: boolean): string {
  if (!isDemo) return href;
  if (href === "/") return "/demo";
  if (href === "/portfolio" || href.startsWith("/portfolio?")) {
    const [path, query = ""] = href.split("?");
    const params = new URLSearchParams(query);
    params.set("mode", "demo");
    return `${path}?${params.toString()}`;
  }
  return href;
}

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
  return pathname.startsWith(tabItem.href);
}
