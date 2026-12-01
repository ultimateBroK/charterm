import { type BlogThemeColor } from "@/lib/blog/posts-data";
import type { AlertTone } from "@/components/panelui/alert";
import type { BadgeVariant } from "@/components/panelui/badge";

export type BlogArticleTheme = BlogThemeColor;
export type BlogPanelColor = "primary" | "info" | "success" | "warning" | "destructive";

export interface BlogThemeStyle {
  name: BlogArticleTheme;
  panelColor: BlogPanelColor;
  badgeVariant: BadgeVariant;
  alertTone: AlertTone;
  accentToken: string;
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
    panelColor: "info",
    badgeVariant: "info",
    alertTone: "info",
    accentToken: "var(--info)",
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
    panelColor: "success",
    badgeVariant: "success",
    alertTone: "success",
    accentToken: "var(--primary)",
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
    panelColor: "warning",
    badgeVariant: "warning",
    alertTone: "warning",
    accentToken: "var(--warning)",
    text: "text-warn",
    badgeBg: "bg-warn/10 text-warn border-warn/25",
    badgeBorder: "border-warn/30",
    gradientBar: "from-warn/80 via-warn to-warning/70",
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
    panelColor: "destructive",
    badgeVariant: "destructive",
    alertTone: "destructive",
    accentToken: "var(--destructive)",
    text: "text-bear",
    badgeBg: "bg-bear/10 text-bear border-bear/25",
    badgeBorder: "border-bear/30",
    gradientBar: "from-bear/80 via-bear to-destructive/70",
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
    panelColor: "primary",
    badgeVariant: "info",
    alertTone: "info",
    accentToken: "var(--chart-3)",
    text: "text-[var(--chart-3)]",
    badgeBg:
      "bg-[color-mix(in_oklab,var(--chart-3)_12%,transparent)] text-[var(--chart-3)] border-[color-mix(in_oklab,var(--chart-3)_28%,transparent)]",
    badgeBorder: "border-[color-mix(in_oklab,var(--chart-3)_32%,transparent)]",
    gradientBar: "from-[var(--chart-3)] via-info to-primary",
    shadowGlow: "",
    activeBg:
      "bg-[color-mix(in_oklab,var(--chart-3)_14%,transparent)] text-foreground border border-[color-mix(in_oklab,var(--chart-3)_32%,transparent)]",
    border: "border-[color-mix(in_oklab,var(--chart-3)_32%,transparent)]",
    ring: "ring-[color-mix(in_oklab,var(--chart-3)_25%,transparent)] bg-[color-mix(in_oklab,var(--chart-3)_12%,transparent)] text-[var(--chart-3)]",
    focusBorder: "focus:border-[var(--chart-3)] focus:ring-1 focus:ring-[color-mix(in_oklab,var(--chart-3)_30%,transparent)]",
    btn: "bg-info text-info-foreground hover:bg-info/90",
    glowDot: "bg-[var(--chart-3)]",
    gradientLine: "via-[color-mix(in_oklab,var(--chart-3)_45%,transparent)]",
  },
  purple: {
    name: "purple",
    panelColor: "primary",
    badgeVariant: "secondary",
    alertTone: "neutral",
    accentToken: "oklch(0.65 0.15 295)",
    text: "text-[oklch(0.56_0.18_295)] dark:text-[oklch(0.74_0.15_295)]",
    badgeBg:
      "bg-[color-mix(in_oklab,oklch(0.65_0.15_295)_12%,transparent)] text-[oklch(0.56_0.18_295)] dark:text-[oklch(0.74_0.15_295)] border-[color-mix(in_oklab,oklch(0.65_0.15_295)_30%,transparent)]",
    badgeBorder: "border-[color-mix(in_oklab,oklch(0.65_0.15_295)_30%,transparent)]",
    gradientBar: "from-[oklch(0.65_0.15_295)] via-primary to-info/70",
    shadowGlow: "",
    activeBg:
      "bg-[color-mix(in_oklab,oklch(0.65_0.15_295)_12%,transparent)] text-foreground border border-[color-mix(in_oklab,oklch(0.65_0.15_295)_30%,transparent)]",
    border: "border-[color-mix(in_oklab,oklch(0.65_0.15_295)_30%,transparent)]",
    ring: "ring-[color-mix(in_oklab,oklch(0.65_0.15_295)_25%,transparent)] bg-[color-mix(in_oklab,oklch(0.65_0.15_295)_12%,transparent)] text-[oklch(0.56_0.18_295)] dark:text-[oklch(0.74_0.15_295)]",
    focusBorder:
      "focus:border-[color-mix(in_oklab,oklch(0.65_0.15_295)_60%,transparent)] focus:ring-1 focus:ring-[color-mix(in_oklab,oklch(0.65_0.15_295)_30%,transparent)]",
    btn: "bg-primary text-primary-foreground hover:bg-primary/90",
    glowDot: "bg-[oklch(0.65_0.15_295)]",
    gradientLine: "via-[color-mix(in_oklab,oklch(0.65_0.15_295)_45%,transparent)]",
  },
};

export function getBlogTheme(theme?: string | null): BlogThemeStyle {
  if (!theme) return BLOG_THEMES.blue;
  return BLOG_THEMES[theme as BlogArticleTheme] || BLOG_THEMES.blue;
}
