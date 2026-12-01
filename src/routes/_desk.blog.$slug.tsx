import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getBlogPostBySlug } from "@/lib/blog/posts-data";

const BlogPostView = lazy(() =>
  import("@/components/blog/blog-post-view").then((m) => ({
    default: m.BlogPostView,
  })),
);

export const Route = createFileRoute("/_desk/blog/$slug")({
  head: ({ params }) => {
    const post = getBlogPostBySlug(params.slug);
    if (!post) {
      return { meta: [{ title: "Không tìm thấy bài viết | Charterm Blog" }] };
    }
    return {
      meta: [
        { title: `${post.title} | Charterm Blog` },
        { name: "description", content: post.excerpt },
      ],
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
