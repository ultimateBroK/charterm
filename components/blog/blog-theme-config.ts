import { BLOG_POSTS, type BlogThemeColor } from "@/lib/blog/posts-data";

export type BlogArticleTheme = BlogThemeColor;

export interface BlogThemeStyle {
  name: BlogArticleTheme;
  text: string;
  badgeBg: string;
  badgeBorder: string;
  gradientBar: string;
  shadowGlow: string;
  activeBg: string;
  border: string;
  ring: string;
  focusBorder: string;
  btn: string;
  glowDot: string;
  gradientLine: string;
}

export const BLOG_THEMES: Record<BlogArticleTheme, BlogThemeStyle> = {
  blue: {
    name: "blue",
    text: "text-blue-500 dark:text-blue-400",
    badgeBg: "bg-blue-500/10 text-blue-500 dark:text-blue-400 border-blue-500/25",
    badgeBorder: "border-blue-500/30",
    gradientBar: "from-blue-600 via-sky-500 to-cyan-400",
    shadowGlow: "shadow-[0_0_12px_rgba(59,130,246,0.6)]",
    activeBg: "bg-blue-500/15 text-blue-300 border border-blue-500/30 shadow-2xs",
    border: "border-blue-500/30",
    ring: "ring-blue-500/25 bg-blue-500/15 text-blue-400 dark:ring-blue-500/30",
    focusBorder: "focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30",
    btn: "bg-blue-600 text-white hover:bg-blue-500 shadow-xs",
    glowDot: "bg-blue-400 shadow-[0_0_8px_#3b82f6]",
    gradientLine: "via-blue-400/40",
  },
  emerald: {
    name: "emerald",
    text: "text-emerald-500 dark:text-emerald-400",
    badgeBg: "bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border-emerald-500/25",
    badgeBorder: "border-emerald-500/30",
    gradientBar: "from-emerald-600 via-emerald-500 to-teal-400",
    shadowGlow: "shadow-[0_0_12px_rgba(16,185,129,0.6)]",
    activeBg: "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-2xs",
    border: "border-emerald-500/30",
    ring: "ring-emerald-500/25 bg-emerald-500/15 text-emerald-400 dark:ring-emerald-500/30",
    focusBorder: "focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/30",
    btn: "bg-emerald-600 text-white hover:bg-emerald-500 shadow-xs",
    glowDot: "bg-emerald-400 shadow-[0_0_8px_#10b981]",
    gradientLine: "via-emerald-400/40",
  },
  amber: {
    name: "amber",
    text: "text-amber-500 dark:text-amber-400",
    badgeBg: "bg-amber-500/10 text-amber-500 dark:text-amber-400 border-amber-500/25",
    badgeBorder: "border-amber-500/30",
    gradientBar: "from-amber-600 via-amber-500 to-yellow-400",
    shadowGlow: "shadow-[0_0_12px_rgba(245,158,11,0.6)]",
    activeBg: "bg-amber-500/15 text-amber-300 border border-amber-500/30 shadow-2xs",
    border: "border-amber-500/30",
    ring: "ring-amber-500/25 bg-amber-500/15 text-amber-400 dark:ring-amber-500/30",
    focusBorder: "focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/30",
    btn: "bg-amber-600 text-white hover:bg-amber-500 shadow-xs",
    glowDot: "bg-amber-400 shadow-[0_0_8px_#f59e0b]",
    gradientLine: "via-amber-400/40",
  },
  red: {
    name: "red",
    text: "text-rose-500 dark:text-rose-400",
    badgeBg: "bg-rose-500/10 text-rose-500 dark:text-rose-400 border-rose-500/25",
    badgeBorder: "border-rose-500/30",
    gradientBar: "from-rose-600 via-rose-500 to-red-400",
    shadowGlow: "shadow-[0_0_12px_rgba(239,68,68,0.6)]",
    activeBg: "bg-rose-500/15 text-rose-300 border border-rose-500/30 shadow-2xs",
    border: "border-rose-500/30",
    ring: "ring-rose-500/25 bg-rose-500/15 text-rose-400 dark:ring-rose-500/30",
    focusBorder: "focus:border-rose-500/60 focus:ring-1 focus:ring-rose-500/30",
    btn: "bg-rose-600 text-white hover:bg-rose-500 shadow-xs",
    glowDot: "bg-rose-400 shadow-[0_0_8px_#f43f5e]",
    gradientLine: "via-rose-400/40",
  },
  indigo: {
    name: "indigo",
    text: "text-indigo-500 dark:text-indigo-400",
    badgeBg: "bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 border-indigo-500/25",
    badgeBorder: "border-indigo-500/30",
    gradientBar: "from-indigo-600 via-indigo-500 to-violet-400",
    shadowGlow: "shadow-[0_0_12px_rgba(99,102,241,0.6)]",
    activeBg: "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 shadow-2xs",
    border: "border-indigo-500/30",
    ring: "ring-indigo-500/25 bg-indigo-500/15 text-indigo-400 dark:ring-indigo-500/30",
    focusBorder: "focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/30",
    btn: "bg-indigo-600 text-white hover:bg-indigo-500 shadow-xs",
    glowDot: "bg-indigo-400 shadow-[0_0_8px_#6366f1]",
    gradientLine: "via-indigo-400/40",
  },
  purple: {
    name: "purple",
    text: "text-purple-500 dark:text-purple-400",
    badgeBg: "bg-purple-500/10 text-purple-500 dark:text-purple-400 border-purple-500/25",
    badgeBorder: "border-purple-500/30",
    gradientBar: "from-purple-600 via-purple-500 to-fuchsia-400",
    shadowGlow: "shadow-[0_0_12px_rgba(168,85,247,0.6)]",
    activeBg: "bg-purple-500/15 text-purple-300 border border-purple-500/30 shadow-2xs",
    border: "border-purple-500/30",
    ring: "ring-purple-500/25 bg-purple-500/15 text-purple-400 dark:ring-purple-500/30",
    focusBorder: "focus:border-purple-500/60 focus:ring-1 focus:ring-purple-500/30",
    btn: "bg-purple-600 text-white hover:bg-purple-500 shadow-xs",
    glowDot: "bg-purple-400 shadow-[0_0_8px_#a855f7]",
    gradientLine: "via-purple-400/40",
  },
};

export function getBlogTheme(theme?: string | null): BlogThemeStyle {
  if (!theme) return BLOG_THEMES.blue;
  return BLOG_THEMES[theme as BlogArticleTheme] || BLOG_THEMES.blue;
}

export function getPostThemeBySlug(slug?: string | null): BlogThemeStyle {
  if (!slug) return BLOG_THEMES.blue;
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  return getBlogTheme(post?.themeColor || "blue");
}
