import type { Metadata } from "next";

import { AcademyHubPage } from "@/components/desk/academy/academy-hub-page";

export const metadata: Metadata = {
  title: "Trading Academy — Phổ cập kiến thức trading | Trader Desk",
  description:
    "Không gian học viện giao dịch có cấu trúc: khái niệm cơ bản, phân tích cơ bản và kỹ thuật, chỉ báo, đọc nến, SMC/ICT và quản trị rủi ro. Song ngữ Việt – Anh.",
};

export default function Page() {
  return <AcademyHubPage />;
}

