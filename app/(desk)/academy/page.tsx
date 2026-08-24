import type { Metadata } from "next";

import { AcademyHubPage } from "@/components/desk/academy/academy-hub-page";
import { AcademySpaceShell } from "@/components/academy/academy-space-shell";

export const metadata: Metadata = {
  title: "Academy Space — Phổ cập kiến thức trading | Trader Desk",
  description:
    "Không gian học viện giao dịch có cấu trúc: khái niệm cơ bản, phân tích cơ bản và kỹ thuật, chỉ báo, đọc nến, SMC/ICT và quản trị rủi ro. Song ngữ Việt – Anh.",
};

export default function Page() {
  return (
    <AcademySpaceShell>
      <AcademyHubPage />
    </AcademySpaceShell>
  );
}
