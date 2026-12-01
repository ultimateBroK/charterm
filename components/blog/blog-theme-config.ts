import { type BlogThemeColor } from "@/lib/blog/posts-data";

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

const BLOG_THEMES: Record<BlogArticleTheme, BlogThemeStyle> = {
  blue: {
    name: "blue",
    text: "text-info",
    badgeBg: "bg-info/10 text-info border-info/25",
    badgeBorder: "border-info/30",
    gradientBar: "from-info/80 via-info to-primary/70",
    shadowGlow: "",
    activeBg: "bg-info/12 text-foreground border border-info/30",
    border: "border-info/30",
    ring: "ring-info/25 bg-info/12 text-info",
    focusBorder: "focus:border-info/60 focus:ring-1 focus:ring-info/30",
    btn: "bg-info text-info-foreground hover:bg-info/90",
    glowDot: "bg-info",
    gradientLine: "via-info/45",
  },
  emerald: {
    name: "emerald",
    text: "text-primary",
    badgeBg: "bg-primary/10 text-primary border-primary/25",
    badgeBorder: "border-primary/30",
    gradientBar: "from-primary/80 via-primary to-bull",
    shadowGlow: "",
    activeBg: "bg-primary/12 text-foreground border border-primary/30",
    border: "border-primary/30",
    ring: "ring-primary/25 bg-primary/12 text-primary",
    focusBorder: "focus:border-primary/60 focus:ring-1 focus:ring-primary/30",
    btn: "bg-primary text-primary-foreground hover:bg-primary/90",
    glowDot: "bg-primary",
    gradientLine: "via-primary/50",
  },
  amber: {
    name: "amber",
    text: "text-warn",
    badgeBg: "bg-warn/10 text-warn border-warn/25",
    badgeBorder: "border-warn/30",
    gradientBar: "from-warn/80 via-warn to-amber-400",
    shadowGlow: "",
    activeBg: "bg-warn/12 text-foreground border border-warn/30",
    border: "border-warn/30",
    ring: "ring-warn/25 bg-warn/12 text-warn",
    focusBorder: "focus:border-warn/60 focus:ring-1 focus:ring-warn/30",
    btn: "bg-warn text-warning-foreground hover:bg-warn/90",
    glowDot: "bg-warn",
    gradientLine: "via-warn/45",
  },
  red: {
    name: "red",
    text: "text-bear",
    badgeBg: "bg-bear/10 text-bear border-bear/25",
    badgeBorder: "border-bear/30",
    gradientBar: "from-bear/80 via-bear to-rose-400",
    shadowGlow: "",
    activeBg: "bg-bear/12 text-foreground border border-bear/30",
    border: "border-bear/30",
    ring: "ring-bear/25 bg-bear/12 text-bear",
    focusBorder: "focus:border-bear/60 focus:ring-1 focus:ring-bear/30",
    btn: "bg-bear text-destructive-foreground hover:bg-bear/90",
    glowDot: "bg-bear",
    gradientLine: "via-bear/45",
  },
  indigo: {
    name: "indigo",
    text: "text-indigo-500 dark:text-indigo-400",
    badgeBg: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border-indigo-500/25",
    badgeBorder: "border-indigo-500/30",
    gradientBar: "from-indigo-500/80 via-indigo-400 to-violet-400",
    shadowGlow: "",
    activeBg: "bg-indigo-500/12 text-foreground border border-indigo-500/30",
    border: "border-indigo-500/30",
    ring: "ring-indigo-500/25 bg-indigo-500/12 text-indigo-400",
    focusBorder: "focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/30",
    btn: "bg-indigo-600 text-white hover:bg-indigo-500",
    glowDot: "bg-indigo-400",
    gradientLine: "via-indigo-400/45",
  },
  purple: {
    name: "purple",
    text: "text-purple-500 dark:text-purple-400",
    badgeBg: "bg-purple-500/10 text-purple-600 dark:text-purple-300 border-purple-500/25",
    badgeBorder: "border-purple-500/30",
    gradientBar: "from-purple-500/80 via-purple-400 to-fuchsia-400",
    shadowGlow: "",
    activeBg: "bg-purple-500/12 text-foreground border border-purple-500/30",
    border: "border-purple-500/30",
    ring: "ring-purple-500/25 bg-purple-500/12 text-purple-400",
    focusBorder: "focus:border-purple-500/60 focus:ring-1 focus:ring-purple-500/30",
    btn: "bg-purple-600 text-white hover:bg-purple-500",
    glowDot: "bg-purple-400",
    gradientLine: "via-purple-400/45",
  },
};

export function getBlogTheme(theme?: string | null): BlogThemeStyle {
  if (!theme) return BLOG_THEMES.blue;
  return BLOG_THEMES[theme as BlogArticleTheme] || BLOG_THEMES.blue;
}
