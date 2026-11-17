import type { LucideIcon } from "lucide-react";
import { BookOpenCheckIcon, BotIcon, CandlestickChartIcon, ClockIcon, WalletIcon } from "lucide-react";

export type ShellHubKey = "terminal" | "macro" | "portfolio" | "model-lab" | "ai";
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
    key: "model-lab",
    href: "/model-lab",
    labelVi: "Playbook",
    labelEn: "Playbook",
    icon: BookOpenCheckIcon,
  },
  {
    key: "ai",
    href: "/chat",
    labelVi: "AI",
    labelEn: "AI",
    icon: BotIcon,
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
  "/model-lab": [
    { id: "funnel", href: "/model-lab", labelVi: "8 Bước Thực Chiến", labelEn: "8-Step PA Funnel", shortLabelVi: "8 Bước", shortLabelEn: "Funnel" },
    { id: "scorecard", href: "/model-lab?tab=scorecard", labelVi: "Chấm Điểm A+ (9đ)", labelEn: "9-Point A+ Grader", shortLabelVi: "Chấm A+", shortLabelEn: "A+ Grade" },
    { id: "sizing", href: "/model-lab?tab=sizing", labelVi: "Tính Lot & Bẫy DCA", labelEn: "Sizing & Anti-DCA", shortLabelVi: "Tính Lot", shortLabelEn: "Sizing" },
    { id: "audit", href: "/model-lab?tab=audit", labelVi: "Kiểm Chứng 100 Lệnh", labelEn: "100-Trade Audit", shortLabelVi: "100 Lệnh", shortLabelEn: "Audit" },
  ],
  "/macro": [
    { id: "sessions", href: "/macro", labelVi: "Phiên ICT", labelEn: "ICT Sessions", shortLabelVi: "Phiên", shortLabelEn: "Sessions" },
    { id: "calendar", href: "/macro?tab=calendar", labelVi: "Lịch Tin Đỏ", labelEn: "Economic Calendar", shortLabelVi: "Tin Đỏ", shortLabelEn: "Calendar" },
    { id: "correlation", href: "/macro?tab=correlation", labelVi: "Tương Quan", labelEn: "Correlation", shortLabelVi: "Tương Quan", shortLabelEn: "Corr" },
  ],
  "/portfolio": [
    { id: "mt5", href: "/portfolio", labelVi: "MT5 Live", labelEn: "MT5 Live", shortLabelVi: "MT5", shortLabelEn: "MT5" },
    { id: "backtest", href: "/portfolio?tab=backtest", labelVi: "Nhật Ký Giao Dịch", labelEn: "Trade Journal", shortLabelVi: "Nhật Ký", shortLabelEn: "Journal" },
    { id: "shadow", href: "/portfolio?tab=shadow", labelVi: "Shadow & Tâm Lý", labelEn: "Shadow & Biases", shortLabelVi: "Shadow", shortLabelEn: "Shadow" },
  ],
  "/chat": [
    { id: "chat", href: "/chat", labelVi: "AI Copilot", labelEn: "AI Copilot" },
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
  if (pathname === "/model-lab") {
    if (tabItem.id === "funnel") return !currentTab || currentTab === "funnel";
    return currentTab === tabItem.id;
  }
  return pathname.startsWith(tabItem.href);
}
