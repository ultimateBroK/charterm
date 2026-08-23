"use client";

import React from "react";
import {
  ScaleIcon,
  CarIcon,
  SearchIcon,
  Building2Icon,
  NetworkIcon,
  UsersIcon,
  TreeDeciduousIcon,
  TvIcon,
  GlobeIcon,
  ShieldCheckIcon,
} from "lucide-react";
import {
  BlogArticleShell,
  type BlogSectionItem,
} from "../blog-article-shell";
import { Part1MaTranCongLyVaHienTruong } from "./tham-hoa-cong-ly-vu-an-nguyen-sy/part-1-ma-tran-cong-ly-va-hien-truong";
import { Part2NghiVanChayAnVaHoSoDieuTra } from "./tham-hoa-cong-ly-vu-an-nguyen-sy/part-2-nghi-van-chay-an-va-ho-so-dieu-tra";
import { Part3HaiBoLuatVaMangLuoiQuyenLuc } from "./tham-hoa-cong-ly-vu-an-nguyen-sy/part-3-hai-bo-luat-va-mang-luoi-quyen-luc";
import { Part4GenZGocCay55VaCuocChienTruyenThong } from "./tham-hoa-cong-ly-vu-an-nguyen-sy/part-4-gen-z-goc-cay-55-va-cuoc-chien-truyen-thong";
import { Part5PhongSuVtv1PhanUngQuocTeVaDuBao } from "./tham-hoa-cong-ly-vu-an-nguyen-sy/part-5-phong-su-vtv1-phan-ung-quoc-te-va-du-bao";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "loi-noi-dau-ma-tran-cong-ly",
    label: "Ma Trận Công Lý & Đối Chiếu Quốc Tế",
    icon: ScaleIcon,
    cat: "Phần 1: Ma Trận Công Lý & Hiện Trường",
  },
  {
    id: "dien-bien-tai-nan-30-5-2025",
    label: "Hiện Trường 30/5 & Sự Đào Tẩu Ghế Phụ",
    icon: CarIcon,
    cat: "Phần 1: Ma Trận Công Lý & Hiện Trường",
  },
  {
    id: "nghi-van-chay-an-ho-so",
    label: "Nghi Vấn Nồng Độ Cồn & Lỗi Sai Hồ Sơ",
    icon: SearchIcon,
    cat: "Phần 2: Nghi Vấn Chạy Án & Sai Phạm Tố Tụng",
  },
  {
    id: "hai-bo-luat-dac-quyen-dang-vien",
    label: "“Hai Bộ Luật” & Đặc Quyền Nomenklatura",
    icon: Building2Icon,
    cat: "Phần 3: Hai Bộ Luật & Mạng Lưới Quyền Lực",
  },
  {
    id: "mang-luoi-quyen-luc-hung-yen",
    label: "Phe Cánh Hưng Yên & Chiếc Ghế Bộ Trưởng",
    icon: NetworkIcon,
    cat: "Phần 3: Hai Bộ Luật & Mạng Lưới Quyền Lực",
  },
  {
    id: "gen-z-the-he-so-khong",
    label: "Gen Z: Thế Hệ 0 & 'Chúng Tao Sẽ Không Đẻ'",
    icon: UsersIcon,
    cat: "Phần 4: Gen Z & Phản Kháng Xã Hội",
  },
  {
    id: "goc-cay-55-va-phan-ung-xa-hoi",
    label: "Gốc Cây 55, MCK (HVL) & Bão Mạng Threads",
    icon: TreeDeciduousIcon,
    cat: "Phần 4: Gen Z & Phản Kháng Xã Hội",
  },
  {
    id: "phong-su-vtv1-man-kich-tay-trang",
    label: "Phóng Sự VTV1 17/8 & Trò Hề Pháp Lý",
    icon: TvIcon,
    cat: "Phần 5: Truyền Thông, Quốc Tế & Dự Báo",
  },
  {
    id: "phan-ung-quoc-te-kinh-te-fdi",
    label: "Báo Chí Quốc Tế & Rủi Ro Kinh Tế FDI",
    icon: GlobeIcon,
    cat: "Phần 5: Truyền Thông, Quốc Tế & Dự Báo",
  },
  {
    id: "du-bao-ket-luan-hai-kich-ban",
    label: "Dự Báo 2 Kịch Bản & Tổng Kết Khảo Cứu",
    icon: ShieldCheckIcon,
    cat: "Phần 5: Truyền Thông, Quốc Tế & Dự Báo",
  },
];

export function ThamHoaCongLyVuAnNguyenSyArticle() {
  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="red"
      topicLabel="Tư pháp & Thể chế Chính trị"
      readTime="45 phút đọc"
    >
      <Part1MaTranCongLyVaHienTruong />
      <Part2NghiVanChayAnVaHoSoDieuTra />
      <Part3HaiBoLuatVaMangLuoiQuyenLuc />
      <Part4GenZGocCay55VaCuocChienTruyenThong />
      <Part5PhongSuVtv1PhanUngQuocTeVaDuBao />
    </BlogArticleShell>
  );
}
