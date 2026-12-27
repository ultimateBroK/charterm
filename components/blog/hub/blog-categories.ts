import type { ComponentType } from "react";
import {
  CandlestickChartIcon,
  CpuIcon,
  LandmarkIcon,
  LayoutGridIcon,
  ScaleIcon,
} from "lucide-react";
import {
  BLOG_CATEGORY_LABELS,
  type BlogPostCategory,
} from "@/lib/blog/posts-data";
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
    icon: LayoutGridIcon,
    color: "primary",
    progressColor: "primary",
    badgeVariant: "secondary",
    textClass: "text-foreground",
    dotClass: "bg-foreground",
  },
  {
    id: "prop-firms",
    label: BLOG_CATEGORY_LABELS["prop-firms"],
    shortLabel: "Quỹ Prop",
    icon: LandmarkIcon,
    color: "primary",
    progressColor: "primary",
    badgeVariant: "success",
    textClass: "text-primary",
    dotClass: "bg-primary",
  },
  {
    id: "trading-craft",
    label: BLOG_CATEGORY_LABELS["trading-craft"],
    shortLabel: "Giao dịch",
    icon: CandlestickChartIcon,
    color: "success",
    progressColor: "success",
    badgeVariant: "success",
    textClass: "text-bull",
    dotClass: "bg-bull",
  },
  {
    id: "tech-ai-philosophy",
    label: BLOG_CATEGORY_LABELS["tech-ai-philosophy"],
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
    label: BLOG_CATEGORY_LABELS["social-political-analysis"],
    shortLabel: "Xã hội & Vĩ mô",
    icon: ScaleIcon,
    color: "warning",
    progressColor: "warning",
    badgeVariant: "warning",
    textClass: "text-warn",
    dotClass: "bg-warn",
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
  "prop-firms",
  "trading-craft",
  "tech-ai-philosophy",
  "social-political-analysis",
]);
