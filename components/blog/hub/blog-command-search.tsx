"use client";

import { useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRightIcon, ClockIcon } from "lucide-react";
import { BLOG_POSTS, type BlogPost } from "@/lib/blog/posts-data";
import { BLOG_CATEGORIES, getBlogCategoryBadgeVariant } from "./blog-categories";
import { Avatar } from "@/components/panelui/avatar";
import { Badge } from "@/components/panelui/badge";
import { Command } from "@/components/panelui/command";

interface BlogCommandSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function PostPreviewPane({ post }: { post: BlogPost }) {
  return (
    <div className="flex h-full flex-col justify-between p-4 gap-4">
      <div className="space-y-3">
        {post.coverImage && (
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg border border-border-subtle bg-muted/30">
            <img
              src={post.coverImage}
              alt={post.title}
              className="size-full object-cover"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={getBlogCategoryBadgeVariant(post.category)} size="sm" className="font-mono">
            {post.categoryName}
          </Badge>
          <span className="inline-flex items-center gap-1 text-micro font-mono tabular-nums text-muted-foreground">
            <ClockIcon className="size-3" />
            {post.readTime}
          </span>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-sm font-bold tracking-tight text-foreground leading-snug">
            {post.title}
          </h3>
          {post.subtitle && (
            <p className="text-xs text-muted-foreground font-sans leading-relaxed line-clamp-2">
              {post.subtitle}
            </p>
          )}
          <p className="text-xs text-foreground/85 leading-relaxed line-clamp-3 pt-1">
            {post.excerpt}
          </p>
        </div>

        {post.stats && post.stats.length > 0 && (
          <div className="space-y-1 pt-2 border-t border-border-subtle">
            {post.stats.slice(0, 2).map((s, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 text-micro font-mono"
              >
                <span className="text-muted-foreground truncate">{s.label}</span>
                <span className="text-foreground font-medium truncate">{s.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-3 border-t border-border-subtle">
        <div className="flex items-center gap-2 min-w-0">
          <Avatar
            size="xs"
            name={post.author.name}
            fallback={<span aria-hidden="true">{post.author.avatar}</span>}
          />
          <span className="text-micro text-muted-foreground truncate">{post.author.name}</span>
        </div>
        <span className="inline-flex items-center gap-1 text-micro font-mono text-primary shrink-0">
          <span>Mở bài</span>
          <ArrowRightIcon className="size-3" />
        </span>
      </div>
    </div>
  );
}

export function BlogCommandSearch({ open, onOpenChange }: BlogCommandSearchProps) {
  const navigate = useNavigate();

  const groupedPosts = useMemo(() => {
    return BLOG_CATEGORIES.filter((c) => c.id !== "all")
      .map((cat) => ({
        category: cat,
        posts: BLOG_POSTS.filter((p) => p.category === cat.id),
      }))
      .filter((group) => group.posts.length > 0);
  }, []);

  const handleOpenPost = (slug: string) => {
    onOpenChange(false);
    void navigate({ to: "/blog/$slug", params: { slug } });
  };

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      hotkey={null}
      label="Tìm kiếm chuyên đề Khảo Cứu"
    >
      <Command variant="split" label="Danh mục Khảo Cứu">
        <Command.Input placeholder="Tìm tiêu đề, tác giả, thẻ chủ đề..." />
        <Command.List className="max-h-[24rem]">
          {groupedPosts.map(({ category, posts }) => {
            const Icon = category.icon;
            return (
              <Command.Group key={category.id} heading={category.label}>
                {posts.map((post) => (
                  <Command.Item
                    key={post.slug}
                    value={post.slug}
                    textValue={`${post.title} ${post.subtitle} ${post.author.name}`}
                    keywords={[...post.tags, post.categoryName, post.author.name]}
                    icon={<Icon className="size-4" />}
                    subtitle={post.author.name}
                    kind={post.readTime}
                    preview={<PostPreviewPane post={post} />}
                    onSelect={() => handleOpenPost(post.slug)}
                  >
                    {post.title}
                  </Command.Item>
                ))}
              </Command.Group>
            );
          })}
          <Command.Empty>Không tìm thấy bài nghiên cứu khớp từ khóa.</Command.Empty>
        </Command.List>
        <Command.Footer lead="Di chuyển bằng mũi tên để xem trước">
          <Command.FooterAction keys={["↵"]}>Đọc bài</Command.FooterAction>
          <Command.FooterDivider />
          <Command.FooterAction keys={["Esc"]}>Đóng</Command.FooterAction>
        </Command.Footer>
      </Command>
    </Command.Dialog>
  );
}
