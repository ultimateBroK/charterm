import type { Metadata } from "next";
import { Suspense } from "react";
import { KnowledgeHubPage } from "@/components/knowledge/knowledge-hub-page";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Thư Viện Tri Thức — Khảo Cứu & Trading Academy | Trader Desk",
  description:
    "Không gian tổng hợp các bài viết nghiên cứu, triết lý game, tâm lý giao dịch và cấu trúc thị trường, cùng giáo trình SMC/ICT bài bản. Song ngữ Việt – Anh.",
};

export default function KnowledgeRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <KnowledgeHubPage />
    </Suspense>
  );
}
