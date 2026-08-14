import { BlogPostView } from "@/components/blog/blog-post-view";
import { BlogSpaceShell } from "@/components/blog/blog-space-shell";
import { BLOG_POSTS } from "@/lib/blog/posts-data";

export async function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  if (!post) return { title: "Bài viết — Blog Space" };

  return {
    title: `${post.title} | Blog Space`,
    description: post.excerpt,
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <BlogSpaceShell showIntro={false}>
      <BlogPostView slug={slug} />
    </BlogSpaceShell>
  );
}
