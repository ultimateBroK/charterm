import type { Metadata } from "next";

import { AcademyHubPage } from "@/components/desk/academy/academy-hub-page";

export const metadata: Metadata = {
  title: "Học viện — Phổ cập kiến thức trading | Trader Desk",
  description:
    "Giáo trình trading có cấu trúc: khái niệm cơ bản, phân tích cơ bản và kỹ thuật, chỉ báo, đọc nến, SMC/ICT và quản trị rủi ro. Song ngữ Việt – Anh.",
};

export default function Page() {
  return <AcademyHubPage />;
}
