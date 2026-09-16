"use client";

import type { LucideIcon } from "lucide-react";
import {
  ActivityIcon,
  ArrowUpRightIcon,
  BookOpenIcon,
  BotIcon,
  CalendarIcon,
  CandlestickChartIcon,
  ClockIcon,
  FlaskConicalIcon,
  GitCompareArrowsIcon,
  GraduationCapIcon,
  ListIcon,
  NewspaperIcon,
  TrendingUpIcon,
  WalletIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useI18n, type Messages } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type NavKey = keyof Messages["nav"];
export type NavSectionKey =
  | "secExecution"
  | "secQuant"
  | "secIntelligence"
  | "secAiHub"
  | "secSpaces"
  | "secMarket"
  | "secTrading";

export type SubNavItem = {
  id: string;
  href: string;
  tabKey: string;
  icon: LucideIcon;
  labelVi: string;
  labelEn: string;
  descVi?: string;
  descEn?: string;
  badge?: string;
  badgeType?: "live" | "ai" | "new";
  matchPaths: string[];
};

export type HubSection = {
  key: string;
  titleKey: string;
  titleVi: string;
  titleEn: string;
  taglineVi: string;
  taglineEn: string;
  rootHref: string;
  icon: LucideIcon;
  badge?: string;
  badgeType?: "live" | "ai";
  matchPrefixes: string[];
  subTabs: SubNavItem[];
};

export type NavItem = {
  href: string;
  key: Exclude<NavKey, "desk" | "secAnalytics" | "secWorkspace" | NavSectionKey>;
  icon: LucideIcon;
  section: NavSectionKey;
  match?: "exact" | "prefix";
  badge?: string;
  badgeType?: "live" | "ai";
  hubKey?: string;
};

export const DESK_NAV: NavItem[] = [
  // 1. Bàn Giao Dịch (Execution & Market)
  { href: "/", key: "terminal", icon: CandlestickChartIcon, section: "secExecution", match: "exact", hubKey: "terminal" },

  // 2. Vĩ Mô & Phiên (Macro & Intelligence)
  { href: "/macro", key: "macro", icon: ClockIcon, section: "secIntelligence", hubKey: "macro" },

  // 3. Tài Khoản & Định Lượng (Portfolio & Quant)
  { href: "/portfolio", key: "portfolio", icon: WalletIcon, section: "secQuant", badge: "LIVE", badgeType: "live", hubKey: "portfolio" },

  // 4. Tri Thức & AI (Knowledge & AI Copilot)
  { href: "/knowledge", key: "knowledge", icon: GraduationCapIcon, section: "secAiHub", hubKey: "knowledge" },
  { href: "/chat", key: "chat", icon: BotIcon, section: "secAiHub", badge: "AI", badgeType: "ai", hubKey: "chat" },
];

export const HUB_SECTIONS: HubSection[] = [
  {
    key: "terminal",
    titleKey: "terminal",
    titleVi: "Bàn Giao Dịch",
    titleEn: "Execution Terminal",
    taglineVi: "Phân tích kỹ thuật SMC & Dòng tiền tổ chức",
    taglineEn: "Smart Money Concepts & Orderflow Execution",
    rootHref: "/",
    icon: CandlestickChartIcon,
    matchPrefixes: ["/"],
    subTabs: [
      {
        id: "analyze",
        href: "/",
        tabKey: "analyze",
        icon: CandlestickChartIcon,
        labelVi: "Biểu Đồ & SMC",
        labelEn: "Chart & SMC",
        descVi: "Order Blocks, Fair Value Gap & Vùng thanh khoản",
        descEn: "Order Blocks, FVG & Institutional Liquidity",
        matchPaths: ["/"],
      },
      {
        id: "forecast",
        href: "/?tab=forecast",
        tabKey: "forecast",
        icon: TrendingUpIcon,
        labelVi: "Dự Báo Xu Hướng",
        labelEn: "Trend Forecast",
        descVi: "Mô hình xác suất AI & Điểm xoay Pivot",
        descEn: "AI Probabilistic Model & Key Pivot Points",
        matchPaths: [],
      },
      {
        id: "overview",
        href: "/?tab=overview",
        tabKey: "overview",
        icon: ActivityIcon,
        labelVi: "Tổng Quan Thị Trường",
        labelEn: "Market Overview",
        descVi: "Chỉ số tổng hợp & biến động đa tài sản",
        descEn: "Multi-asset volatility & composite indices",
        matchPaths: [],
      },
      {
        id: "watchlist",
        href: "/?tab=watchlist",
        tabKey: "watchlist",
        icon: ListIcon,
        labelVi: "Danh Mục Theo Dõi",
        labelEn: "Watchlist",
        descVi: "Theo dõi giá thời gian thực & cảnh báo",
        descEn: "Real-time pricing, spreads & alerts",
        matchPaths: [],
      },
    ],
  },
  {
    key: "macro",
    titleKey: "macro",
    titleVi: "Vĩ Mô & Phiên",
    titleEn: "Macro & Intelligence",
    taglineVi: "Thời gian phiên giao dịch ICT & Lịch kinh tế",
    taglineEn: "ICT Killzones & Global Economic News",
    rootHref: "/macro",
    icon: ClockIcon,
    matchPrefixes: ["/macro"],
    subTabs: [
      {
        id: "all",
        href: "/macro",
        tabKey: "all",
        icon: ClockIcon,
        labelVi: "Tổng Quan 2 Cột",
        labelEn: "Dual Overview",
        descVi: "Phiên ICT & Lịch kinh tế hợp nhất song song",
        descEn: "Unified ICT sessions & economic calendar side-by-side",
        matchPaths: ["/macro"],
      },
      {
        id: "sessions",
        href: "/macro?tab=sessions",
        tabKey: "sessions",
        icon: ClockIcon,
        labelVi: "Phiên ICT",
        labelEn: "ICT Sessions",
        descVi: "London, New York AM/PM & Silver Bullet",
        descEn: "London, NY Killzones & Silver Bullet timing",
        matchPaths: [],
      },
      {
        id: "calendar",
        href: "/macro?tab=calendar",
        tabKey: "calendar",
        icon: CalendarIcon,
        labelVi: "Lịch Kinh Tế",
        labelEn: "Economic Calendar",
        descVi: "Sự kiện high-impact & tin tức CPI/FOMC/NFP",
        descEn: "High-impact releases, CPI/FOMC/NFP calendar",
        matchPaths: [],
      },
      {
        id: "correlation",
        href: "/macro?tab=correlation",
        tabKey: "correlation",
        icon: GitCompareArrowsIcon,
        labelVi: "Ma Trận Tương Quan",
        labelEn: "Correlation Matrix",
        descVi: "Hệ số tương quan Pearson đa cặp tiền tệ",
        descEn: "Pearson correlation across FX pairs & Metals",
        matchPaths: [],
      },
    ],
  },
  {
    key: "portfolio",
    titleKey: "portfolio",
    titleVi: "Tài Khoản & Lab",
    titleEn: "Portfolio & Quant",
    taglineVi: "Quản lý vị thế MT5 & Thử nghiệm định lượng",
    taglineEn: "MetaTrader 5 Positions & Quantitative Lab",
    rootHref: "/portfolio",
    icon: WalletIcon,
    badge: "LIVE",
    badgeType: "live",
    matchPrefixes: ["/portfolio"],
    subTabs: [
      {
        id: "mt5",
        href: "/portfolio",
        tabKey: "mt5",
        icon: WalletIcon,
        labelVi: "MT5 Live Terminal",
        labelEn: "MT5 Live Terminal",
        descVi: "Kết nối MetaTrader 5, lệnh mở & số dư live",
        descEn: "Live MT5 bridge, open orders & live balance",
        badge: "LIVE",
        badgeType: "live",
        matchPaths: ["/portfolio"],
      },
      {
        id: "backtest",
        href: "/portfolio?tab=backtest",
        tabKey: "backtest",
        icon: FlaskConicalIcon,
        labelVi: "Nhật Ký & Tín Hiệu AI",
        labelEn: "Journal & AI Signals",
        descVi: "Nhật ký giao dịch & theo dõi hiệu suất tín hiệu",
        descEn: "Trade journal & AI signal performance tracker",
        matchPaths: [],
      },
    ],
  },
  {
    key: "knowledge",
    titleKey: "knowledge",
    titleVi: "Thư Viện Tri Thức",
    titleEn: "Knowledge & Academy",
    taglineVi: "Khảo cứu học thuật & Giáo trình thực chiến",
    taglineEn: "Academic Research & SMC Trading Curriculum",
    rootHref: "/knowledge",
    icon: GraduationCapIcon,
    matchPrefixes: ["/knowledge", "/blog", "/academy"],
    subTabs: [
      {
        id: "blog",
        href: "/knowledge",
        tabKey: "blog",
        icon: NewspaperIcon,
        labelVi: "Khảo Cứu & Triết Lý",
        labelEn: "Research & Essays",
        descVi: "Khảo cứu tâm lý, triết lý & chiến lược",
        descEn: "Market psychology, essays & deep dives",
        matchPaths: ["/blog", "/knowledge"],
      },
      {
        id: "academy",
        href: "/knowledge?tab=academy",
        tabKey: "academy",
        icon: GraduationCapIcon,
        labelVi: "Trading Academy",
        labelEn: "Trading Academy",
        descVi: "Giáo trình bài bản từ nền tảng đến chuyên sâu",
        descEn: "Structured SMC/ICT curriculum & playbooks",
        matchPaths: ["/academy"],
      },
    ],
  },
  {
    key: "chat",
    titleKey: "chat",
    titleVi: "AI Copilot & Trợ Lý",
    titleEn: "AI Trading Copilot",
    taglineVi: "Phân tích cấu trúc SMC & giải đáp chiến lược thị trường",
    taglineEn: "Structural SMC analysis & market strategy assistance",
    rootHref: "/chat",
    icon: BotIcon,
    badge: "AI",
    badgeType: "ai",
    matchPrefixes: ["/chat"],
    subTabs: [
      {
        id: "chat",
        href: "/chat",
        tabKey: "chat",
        icon: BotIcon,
        labelVi: "AI Copilot Workspace",
        labelEn: "AI Copilot Workspace",
        descVi: "Hội thoại trực tiếp phân tích lệnh & hỏi đáp thị trường",
        descEn: "Live conversational AI assistant for trade setups",
        badge: "AI",
        badgeType: "ai",
        matchPaths: ["/chat"],
      },
    ],
  },
];

export function isNavActive(pathname: string, item: NavItem) {
  const hub = HUB_SECTIONS.find((h) => h.key === item.hubKey);
  if (hub) {
    return hub.matchPrefixes.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`)
    );
  }
  if (item.match === "exact") return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function matchCurrentSection(pathname: string): HubSection | null {
  return (
    HUB_SECTIONS.find((sec) =>
      sec.matchPrefixes.some(
        (p) => pathname === p || pathname.startsWith(`${p}/`)
      )
    ) || null
  );
}

export function getActiveSubTabId(
  pathname: string,
  searchTab: string | null,
  section: HubSection
): string {
  if (searchTab) {
    const found = section.subTabs.find(
      (st) => st.tabKey === searchTab || st.id === searchTab
    );
    if (found) return found.id;
  }
  for (const st of section.subTabs) {
    if (
      st.matchPaths.some(
        (p) =>
          p !== "/" &&
          p !== section.rootHref &&
          (pathname === p || pathname.startsWith(`${p}/`))
      )
    ) {
      return st.id;
    }
  }
  return section.subTabs[0].id;
}

type AppNavProps = {
  collapsed?: boolean;
  onNavigate?: () => void;
  className?: string;
};

/**
 * Glamorous Mobile navigation content displayed inside the Sheet drawer.
 */
export function AppNav({ onNavigate, className }: AppNavProps) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const searchTab = searchParams ? searchParams.get("tab") : null;
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  return (
    <nav className={cn("flex flex-col gap-3 select-none", className)} aria-label="Mobile Navigation">
      {/* 5 Core Hubs with Glamorous Sub-cards */}
      {DESK_NAV.map((item) => {
        const active = isNavActive(pathname, item);
        const Icon = item.icon;
        const label = t.nav[item.key] || item.key;
        const matchingHub = HUB_SECTIONS.find((h) => h.key === item.hubKey);

        return (
            <div
              key={item.href}
              className={cn(
                "flex flex-col gap-1.5 rounded-2xl p-2 transition-all duration-200",
                active
                  ? "bg-primary/8 border border-primary/25"
                  : "bg-card/40 border border-border/30"
              )}
            >
              <Link
                href={item.href}
                onClick={() => onNavigate?.()}
                className={cn(
                  "group relative flex items-center justify-between rounded-xl px-3 py-2 text-xs transition-all duration-150",
                  "min-h-10 touch-manipulation font-semibold",
                  active
                    ? "bg-primary/15 text-primary ring-1 ring-inset ring-primary/30"
                    : "text-foreground hover:bg-accent/60"
                )}
              >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={cn(
                    "size-7 rounded-lg flex items-center justify-center shrink-0 border",
                    active
                      ? "bg-primary/30 border-primary/50 text-primary"
                      : "bg-muted/50 border-border/50 text-muted-foreground"
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="truncate text-[13px] font-bold">{label}</span>
                  {matchingHub && (
                    <span className="text-[10px] text-muted-foreground truncate font-normal">
                      {isVi ? matchingHub.taglineVi : matchingHub.taglineEn}
                    </span>
                  )}
                </div>
              </div>

              {item.badge && (
                <span
                  className={cn(
                    "text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border uppercase tracking-wider",
                    item.badgeType === "live"
                      ? "bg-bull/10 text-bull border-bull/30 animate-pulse"
                      : "bg-primary/10 text-primary border-primary/30"
                  )}
                >
                  {item.badge}
                </span>
              )}
            </Link>

            {/* Sub-tabs list under this Hub */}
            {matchingHub && matchingHub.subTabs.length > 0 && (
              <div className="flex flex-col gap-1 pl-3 pr-1 py-1 border-l-2 border-border/60 ml-3.5 my-0.5">
                {matchingHub.subTabs.map((st) => {
                  const subActive = st.id === getActiveSubTabId(pathname, searchTab, matchingHub);
                  const SubIcon = st.icon;
                  const subLabel = isVi ? st.labelVi : st.labelEn;
                  const subDesc = isVi ? st.descVi : st.descEn;

                  return (
                    <Link
                      key={st.id}
                      href={st.href}
                      onClick={() => onNavigate?.()}
                      className={cn(
                        "flex items-center justify-between rounded-xl px-2.5 py-2 text-xs transition-colors",
                        "min-h-9 touch-manipulation",
                        subActive
                          ? "bg-primary/15 text-primary font-medium border border-primary/30"
                          : "text-muted-foreground hover:text-foreground hover:bg-accent/40 border border-transparent"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SubIcon className={cn("size-3.5 shrink-0", subActive ? "text-primary" : "text-muted-foreground/70")} />
                        <div className="flex flex-col min-w-0">
                          <span className="truncate text-[12px] font-medium">{subLabel}</span>
                          {subDesc && (
                            <span className="text-[10px] text-muted-foreground/70 truncate">
                              {subDesc}
                            </span>
                          )}
                        </div>
                      </div>
                      {st.badge && (
                        <span className="text-[8px] font-mono font-bold px-1 py-0.2 rounded border bg-bull/10 text-bull border-bull/25">
                          {st.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
