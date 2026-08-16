"use client";

import React from "react";
import {
  FactoryIcon,
  HistoryIcon,
  BookOpenIcon,
  FlameIcon,
  CoinsIcon,
  ShuffleIcon,
  LockIcon,
  Building2Icon,
  ZapIcon,
  TrendingDownIcon,
  SkullIcon,
  BuildingIcon,
  HandshakeIcon,
  VoteIcon,
  ScaleIcon,
  BombIcon,
} from "lucide-react";
import {
  BlogArticleShell,
  type BlogSectionItem,
} from "../blog-article-shell";
import { Part1FinancializedCapitalismReaganomics } from "./wall-street-co-may-san-xuat-khung/part-1-financialized-capitalism-reaganomics";
import { Part2SecuritizationDerivativesDidmca } from "./wall-street-co-may-san-xuat-khung/part-2-securitization-derivatives-didmca";
import { Part3LehmanBrothersCollapseBailout } from "./wall-street-co-may-san-xuat-khung/part-3-lehman-brothers-collapse-bailout";
import { Part4ShadowBankingCloTimebomb } from "./wall-street-co-may-san-xuat-khung/part-4-shadow-banking-clo-timebomb";

const SECTIONS: BlogSectionItem[] = [
  { id: "financialized-capitalism", label: "Financialized Capitalism", icon: FactoryIcon, cat: "Phần 1: Khởi nguồn & Hệ tư tưởng" },
  { id: "dai-suy-thoai-1929-glass-steagall", label: "Đêm trường 1929 & Glass-Steagall", icon: HistoryIcon, cat: "Phần 1: Khởi nguồn & Hệ tư tưởng" },
  { id: "reaganomics-hayek-friedman", label: "Reaganomics & Tôn giáo Thị trường", icon: BookOpenIcon, cat: "Phần 1: Khởi nguồn & Hệ tư tưởng" },
  { id: "lieu-phap-soc-chile-1982", label: "'Liệu pháp sốc' Chile 1982", icon: FlameIcon, cat: "Phần 1: Khởi nguồn & Hệ tư tưởng" },
  { id: "petrodollar-didmca-1980", label: "Cú sốc Nixon 1971 & DIDMCA 1980", icon: CoinsIcon, cat: "Phần 2: Cởi trói Thể chế & Phái sinh" },
  { id: "khung-hoang-sl-garn-st-germain", label: "Thảm kịch S&L & Garn-St. Germain", icon: FlameIcon, cat: "Phần 2: Cởi trói Thể chế & Phái sinh" },
  { id: "securitization-mbs-remic", label: "Cách mạng Securitization (MBS)", icon: ShuffleIcon, cat: "Phần 2: Cởi trói Thể chế & Phái sinh" },
  { id: "sec-rule-3a7-shadow-banking", label: "SEC Rule 3a-7 & Shadow Banking", icon: LockIcon, cat: "Phần 2: Cởi trói Thể chế & Phái sinh" },
  { id: "sup-do-glass-steagall-citigroup", label: "Đảo chính Glass-Steagall & Citigroup", icon: Building2Icon, cat: "Phần 2: Cởi trói Thể chế & Phái sinh" },
  { id: "derivatives-cfma-2000-cds", label: "Vũ khí Phái sinh: CFMA 2000 & CDS", icon: ZapIcon, cat: "Phần 2: Cởi trói Thể chế & Phái sinh" },
  { id: "tien-re-fed-cantillon", label: "'Tiền rẻ' FED & Hiệu ứng Cantillon", icon: CoinsIcon, cat: "Phần 3: Cơn Điên Subprime & Khủng Hoảng 2008" },
  { id: "ninja-loans-vo-no-mbs", label: "Bơm Bong Bóng: NINJA Loans & ARM", icon: TrendingDownIcon, cat: "Phần 3: Cơn Điên Subprime & Khủng Hoảng 2008" },
  { id: "lehman-brothers-sup-do", label: "Lehman Brothers sụp đổ (Đòn bẩy 31:1)", icon: SkullIcon, cat: "Phần 3: Cơn Điên Subprime & Khủng Hoảng 2008" },
  { id: "fannie-freddie-ap-luc-bac-kinh", label: "Fannie/Freddie & Đòi nợ Bắc Kinh", icon: BuildingIcon, cat: "Phần 3: Cơn Điên Subprime & Khủng Hoảng 2008" },
  { id: "warren-buffett-keo-goldman", label: "Kèo 'Thuốc độc' của Warren Buffett", icon: HandshakeIcon, cat: "Phần 3: Cơn Điên Subprime & Khủng Hoảng 2008" },
  { id: "cuu-tro-tarp-700-ty", label: "Gói cứu trợ TARP 700 Tỷ USD", icon: VoteIcon, cat: "Phần 3: Cơn Điên Subprime & Khủng Hoảng 2008" },
  { id: "tro-he-cai-cach-dodd-frank", label: "Dodd-Frank 2010 & Quy tắc Volcker", icon: ScaleIcon, cat: "Phần 4: Shadow Banking & Quả Bom CLO" },
  { id: "shadow-banking-svb-2023", label: "Shadow Banking & Sụp đổ SVB 2023", icon: LockIcon, cat: "Phần 4: Shadow Banking & Quả Bom CLO" },
  { id: "clo-qua-bom-hen-gio", label: "CLO - Quả bom hẹn giờ mới", icon: BombIcon, cat: "Phần 4: Shadow Banking & Quả Bom CLO" },
  { id: "kich-ban-no-clo-viet-nam", label: "Kịch bản bom nổ & Tác động VN", icon: TrendingDownIcon, cat: "Phần 4: Shadow Banking & Quả Bom CLO" },
  { id: "ket-luan-triet-hoc-5-don-dap-tra", label: "Cáo trạng 80 năm & 5 đòn phản biện", icon: BookOpenIcon, cat: "Phần 4: Shadow Banking & Quả Bom CLO" },
  { id: "nguon-tai-lieu-tham-khao", label: "Danh mục tài liệu tham khảo", icon: BookOpenIcon, cat: "Phần 4: Shadow Banking & Quả Bom CLO" },
];

export function WallStreetCoMaySanXuatKhungArticle() {
  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="emerald"
      topicLabel="Tài chính Vĩ mô & Thể chế Phố Wall"
      readTime="45 phút đọc"
    >
      <Part1FinancializedCapitalismReaganomics />
      <Part2SecuritizationDerivativesDidmca />
      <Part3LehmanBrothersCollapseBailout />
      <Part4ShadowBankingCloTimebomb />
    </BlogArticleShell>
  );
}
