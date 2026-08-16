"use client";

import React from "react";
import {
  FileTextIcon,
  BookOpenIcon,
  BuildingIcon,
  GlobeIcon,
  FlameIcon,
  CpuIcon,
  CarIcon,
  ScaleIcon,
  TrendingUpIcon,
  HistoryIcon,
} from "lucide-react";
import {
  BlogArticleShell,
  type BlogSectionItem,
} from "../blog-article-shell";
import { Part1ChiThi20Greenwashing } from "./man-kich-bat-coc-thu-o-e-cuu-mot/part-1-chi-thi-20-greenwashing";
import { Part2NghichLyDienThanVinfast } from "./man-kich-bat-coc-thu-o-e-cuu-mot/part-2-nghich-ly-dien-than-vinfast";
import { Part3VanhDai1VaXanhSM } from "./man-kich-bat-coc-thu-o-e-cuu-mot/part-3-vanh-dai-1-va-xanh-sm";
import { Part4BucTuongNoLangAnLac } from "./man-kich-bat-coc-thu-o-e-cuu-mot/part-4-buc-tuong-no-lang-an-lac";

const SECTIONS: BlogSectionItem[] = [
  { id: "chi-thi-20-menh-lenh", label: "1. Chỉ Thị 20 & Cưỡng Chế Kinh Tế", icon: FileTextIcon, cat: "Phần 1: Chính sách & Ngụy biện" },
  { id: "bai-giang-tu-si-tk21", label: "2. Đạo Đức Giả Của 'Tu Sĩ' TK21", icon: BookOpenIcon, cat: "Phần 1: Chính sách & Ngụy biện" },
  { id: "cui-prodest-4-nhom-loi-ich", label: "3. Cui Prodest? - 4 Nhóm Hưởng Lợi", icon: BuildingIcon, cat: "Phần 1: Chính sách & Ngụy biện" },
  { id: "greenwashing-va-bay-esg", label: "4. Trò Hề Greenwashing & Xiềng Xích ESG", icon: GlobeIcon, cat: "Phần 1: Chính sách & Ngụy biện" },
  { id: "nghich-ly-nhiet-dien-than", label: "5. Nghịch Lý: Cắm Sạc Nuôi Điện Than", icon: FlameIcon, cat: "Phần 2: Năng lượng & Chuỗi cung ứng" },
  { id: "giai-ma-cong-nghe-vinfast", label: "6. Lõi Xe VinFast & Bức Tường Trụ Sạc", icon: CpuIcon, cat: "Phần 2: Năng lượng & Chuỗi cung ứng" },
  { id: "vanh-dai-1-man-kich-don-duong", label: "7. Vành Đai 1: Màn Kịch Bắt Cóc Thủ Đô", icon: CarIcon, cat: "Phần 3: Vành Đai 1 & Xanh SM" },
  { id: "giam-sat-anpr-hop-dong-no-le", label: "8. Giám Sát ANPR & Hợp Đồng Nô Lệ Xanh SM", icon: ScaleIcon, cat: "Phần 3: Vành Đai 1 & Xanh SM" },
  { id: "buc-tuong-no-2026-vinhomes", label: "9. Bức Tường Nợ 2026 & 'Bò Sữa' Khô Máu", icon: TrendingUpIcon, cat: "Phần 4: Khủng hoảng Tài chính" },
  { id: "ngu-ngon-lang-an-lac-5-cau-hoi", label: "10. Ngụ Ngôn Làng An Lạc & 5 Thần Chú", icon: HistoryIcon, cat: "Phần 4: Khủng hoảng Tài chính" },
];

export function ManKichBatCocThuDoArticle() {
  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      topicLabel="Địa chính trị & Kinh tế Thể chế"
      readTime="35 phút đọc"
    >
      <Part1ChiThi20Greenwashing />
      <Part2NghichLyDienThanVinfast />
      <Part3VanhDai1VaXanhSM />
      <Part4BucTuongNoLangAnLac />
    </BlogArticleShell>
  );
}
