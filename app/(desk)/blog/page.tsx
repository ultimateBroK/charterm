import { BlogHubPage } from "@/components/blog/blog-hub-page";
import { BlogSpaceShell } from "@/components/blog/blog-space-shell";

export const metadata = {
  title: "Blog Space — Trực quan hóa Bài viết & Bàn luận | Trader Desk",
  description:
    "Không gian tổng hợp các bài viết nghiên cứu, triết lý game, tâm lý giao dịch và cấu trúc thị trường được trực quan hóa sinh động.",
};

export default function Page() {
  return (
    <BlogSpaceShell>
      <BlogHubPage />
    </BlogSpaceShell>
  );
}
