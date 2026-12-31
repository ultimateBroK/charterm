import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getBlogPostTitleBySlug } from "@/lib/blog/post-titles";

const BlogPostView = lazy(() =>
  import("@/components/blog/blog-post-view").then((m) => ({
    default: m.BlogPostView,
  })),
);

export const Route = createFileRoute("/_desk/blog/$slug")({
  head: ({ params }) => {
    const title = getBlogPostTitleBySlug(params.slug);
    if (!title) {
      return { meta: [{ title: "Không tìm thấy bài viết - Charterm Blog" }] };
    }
    return {
      meta: [{ title: `${title} - Charterm Blog` }],
    };
  },
  component: BlogSlugRoute,
});

function BlogSlugRoute() {
  const { slug } = Route.useParams();
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <BlogPostView slug={slug} />
    </Suspense>
  );
}
