import { BlogPostView } from "@/components/blog/blog-post-view";

export const metadata = {
  title: "Mirror's Edge — Nghiên cứu cốt truyện & ẩn dụ | Khảo Cứu & Blog",
  description:
    "Cốt truyện, ẩn dụ đời thực và bài học cuộc sống từ Mirror's Edge (2008) và Mirror's Edge: Catalyst (2016).",
};

export default function Page() {
  return <BlogPostView slug="mirrors-edge" />;
}
