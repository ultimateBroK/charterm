import type { LucideIcon } from "lucide-react";
import { BookOpenCheckIcon, BookOpenIcon, BotIcon, CandlestickChartIcon, ClockIcon, TargetIcon, WalletIcon } from "lucide-react";

export type ShellHubKey = "terminal" | "macro" | "portfolio" | "playbook" | "ai" | "blog" | "orb";
export type ShellHubItem = {
  key: ShellHubKey;
  href: string;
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
    mobileLabelEn: "Portf.",
    icon: WalletIcon,
  },
  {
    key: "playbook",
    href: "/playbook",
    labelVi: "Playbook",
    labelEn: "Playbook",
    mobileLabelVi: "Play",
    mobileLabelEn: "Play",
    icon: BookOpenCheckIcon,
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
  {
    key: "orb",
    href: "/orb",
    labelVi: "ORB + FVG",
    labelEn: "ORB + FVG",
    mobileLabelVi: "ORB",
    mobileLabelEn: "ORB",
    icon: TargetIcon,
    badge: "LIVE",
    badgeType: "live",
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
    { id: "funnel", href: "/playbook", labelVi: "Đọc Thị Trường", labelEn: "Market Read", shortLabelVi: "Đọc Chart", shortLabelEn: "Read" },
    { id: "pretrade", href: "/playbook?tab=pretrade", labelVi: "Cổng Vào Lệnh", labelEn: "Pre-Trade Gate", shortLabelVi: "Vào Lệnh", shortLabelEn: "Gate" },
    { id: "live", href: "/playbook?tab=live", labelVi: "Tín Hiệu Live", labelEn: "Live Signals", shortLabelVi: "Live", shortLabelEn: "Live" },
    { id: "backtest", href: "/playbook?tab=backtest", labelVi: "Kiểm Chứng 100T", labelEn: "100T Backtest", shortLabelVi: "Backtest", shortLabelEn: "Audit" },
  ],
  "/orb": [
    { id: "live", href: "/orb", labelVi: "Chart & Live", labelEn: "Live Chart", shortLabelVi: "Live", shortLabelEn: "Live" },
    { id: "history", href: "/orb?tab=history", labelVi: "Lịch Sử & 4 Mã", labelEn: "History & 4 Pairs", shortLabelVi: "Lịch Sử", shortLabelEn: "History" },
  ],
  "/macro": [
    { id: "sessions", href: "/macro", labelVi: "Phiên ICT", labelEn: "ICT Sessions", shortLabelVi: "Phiên", shortLabelEn: "Sessions" },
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
  if (pathname === "/orb" || pathname.startsWith("/orb/")) {
    if (tabItem.id === "live") return !currentTab || currentTab === "live";
    if (tabItem.id === "history") return currentTab === "history" || currentTab === "ledger";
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
  return pathname.startsWith(tabItem.href);
}
