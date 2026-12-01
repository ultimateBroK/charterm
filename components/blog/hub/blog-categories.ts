import type { ComponentType } from "react";
import {
  BrainIcon,
  CpuIcon,
  Gamepad2Icon,
  LayersIcon,
  ScaleIcon,
  SparklesIcon,
} from "lucide-react";
import type { BlogPostCategory } from "@/lib/blog/posts-data";
import type { BadgeVariant } from "@/components/panelui/badge";
import type { ChipColor } from "@/components/panelui/chip";
import type { ProgressColor } from "@/components/panelui/progress";

export interface BlogCategoryMeta {
  id: BlogPostCategory | "all";
  label: string;
  shortLabel: string;
  icon: ComponentType<{ className?: string }>;
  color: ChipColor;
  progressColor: ProgressColor;
  badgeVariant: BadgeVariant;
  textClass: string;
  dotClass: string;
}

export const BLOG_CATEGORIES: BlogCategoryMeta[] = [
  {
    id: "all",
    label: "Tất cả",
    shortLabel: "Tất cả",
    icon: SparklesIcon,
    color: "primary",
    progressColor: "primary",
    badgeVariant: "secondary",
    textClass: "text-foreground",
    dotClass: "bg-foreground",
  },
  {
    id: "tech-ai-philosophy",
    label: "Công nghệ & AI",
    shortLabel: "AI & Tech",
    icon: CpuIcon,
    color: "info",
    progressColor: "info",
    badgeVariant: "info",
    textClass: "text-info",
    dotClass: "bg-info",
  },
  {
    id: "social-political-analysis",
    label: "Xã hội & Tư pháp",
    shortLabel: "Xã hội",
    icon: ScaleIcon,
    color: "warning",
    progressColor: "warning",
    badgeVariant: "warning",
    textClass: "text-warn",
    dotClass: "bg-warn",
  },
  {
    id: "trading-psychology",
    label: "Tâm lý Giao dịch",
    shortLabel: "Tâm lý",
    icon: BrainIcon,
    color: "success",
    progressColor: "success",
    badgeVariant: "success",
    textClass: "text-bull",
    dotClass: "bg-bull",
  },
  {
    id: "market-structure",
    label: "Cấu trúc Thị trường",
    shortLabel: "Thị trường",
    icon: LayersIcon,
    color: "primary",
    progressColor: "primary",
    badgeVariant: "success",
    textClass: "text-primary",
    dotClass: "bg-primary",
  },
  {
    id: "game-philosophy",
    label: "Triết học & Game",
    shortLabel: "Triết học",
    icon: Gamepad2Icon,
    color: "destructive",
    progressColor: "destructive",
    badgeVariant: "destructive",
    textClass: "text-bear",
    dotClass: "bg-bear",
  },
];

const CATEGORY_META_MAP = new Map<BlogPostCategory | "all", BlogCategoryMeta>(
  BLOG_CATEGORIES.map((cat) => [cat.id, cat]),
);

export function getBlogCategoryMeta(category: BlogPostCategory | "all"): BlogCategoryMeta {
  return CATEGORY_META_MAP.get(category) ?? BLOG_CATEGORIES[0]!;
}

export function getBlogCategoryBadgeVariant(category: BlogPostCategory): BadgeVariant {
  return getBlogCategoryMeta(category).badgeVariant;
}

export function getBlogCategoryTextClass(category: BlogPostCategory): string {
  return getBlogCategoryMeta(category).textClass;
}

export const VALID_BLOG_CATEGORIES = new Set<BlogPostCategory>([
  "tech-ai-philosophy",
  "social-political-analysis",
  "trading-psychology",
  "market-structure",
  "game-philosophy",
]);
