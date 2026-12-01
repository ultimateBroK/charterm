import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

const BlogHubPage = lazy(() =>
  import("@/components/blog/blog-hub-page").then((m) => ({
    default: m.BlogHubPage,
  })),
);

export const Route = createFileRoute("/_desk/blog/")({
  head: () => ({
    meta: [
      { title: "Khảo Cứu & Blog | Charterm" },
      {
        name: "description",
        content:
          "Các bài nghiên cứu chuyên sâu về cấu trúc thị trường, tâm lý giao dịch, công nghệ AI và phân tích thể chế.",
      },
    ],
  }),
  component: BlogIndexRoute,
});

function BlogIndexRoute() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <BlogHubPage />
    </Suspense>
  );
}
