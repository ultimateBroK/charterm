import { BlogPostView } from "@/components/blog/blog-post-view";
import { BLOG_POSTS } from "@/lib/blog/posts-data";

export async function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  if (!post) return { title: "Bài viết — Khảo Cứu & Blog" };

  return {
    title: `${post.title} | Khảo Cứu & Blog`,
    description: post.excerpt,
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <BlogPostView slug={slug} />;
}

