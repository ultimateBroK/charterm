"use client";

import { useMemo, useState, type ComponentType } from "react";
import { Streamdown, type Components } from "streamdown";
import {
  ActivityIcon,
  AlertTriangleIcon,
  AnchorIcon,
  AwardIcon,
  BarChart3Icon,
  BombIcon,
  BookOpenIcon,
  BoxesIcon,
  BrainIcon,
  Building2Icon,
  BuildingIcon,
  CalculatorIcon,
  CalendarClockIcon,
  CandlestickChart,
  CarIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClockIcon,
  CoinsIcon,
  CompassIcon,
  CpuIcon,
  DatabaseIcon,
  DollarSignIcon,
  DropletsIcon,
  EyeIcon,
  FactoryIcon,
  FileCheckIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FilterIcon,
  FlameIcon,
  GaugeIcon,
  GavelIcon,
  GitBranchIcon,
  GlobeIcon,
  GraduationCapIcon,
  HandIcon,
  HandshakeIcon,
  HeartIcon,
  HelpCircleIcon,
  HistoryIcon,
  InfoIcon,
  LandmarkIcon,
  LayersIcon,
  LeafIcon,
  LockIcon,
  NetworkIcon,
  QuoteIcon,
  RadioIcon,
  ScaleIcon,
  ScrollTextIcon,
  SearchIcon,
  ServerIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  ShuffleIcon,
  SkullIcon,
  SlidersIcon,
  SmartphoneIcon,
  TargetIcon,
  TreeDeciduousIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  TvIcon,
  UsersIcon,
  VoteIcon,
  WindIcon,
  ZapIcon,
} from "lucide-react";
import {
  parseMarkdownBlog,
  type MarkdownBlogBlock,
  type MarkdownBlogThemeColor,
} from "@/lib/blog/markdown-blocks";
import {
  ArticleCallout,
  ArticleCard,
  ArticleCodeBlock,
  ArticleComparisonSplit,
  ArticleDivider,
  ArticleEpigraph,
  ArticleImage,
  ArticleKeyFacts,
  ArticleMetricBars,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleSection,
  ArticleSpecGrid,
  ArticleStepTimeline,
  ArticleSubheading,
  BlogArticleShell,
  type ArticleComparisonSide,
  type ArticleKeyFactItem,
  type ArticleMetricBarItem,
  type ArticleSpecItem,
  type ArticleStepItem,
  type BlogSectionItem,
} from "./blog-article-shell";
import { LatexMath } from "./diagrams/latex-math";
import { MermaidDiagram } from "./diagrams/mermaid-diagram";
import { Badge, type BadgeVariant } from "@/components/panelui/badge";
import { Card } from "@/components/panelui/card";
import { Progress } from "@/components/panelui/progress";
import { Table } from "@/components/panelui/table";
import { BLOG_WIDGET_REGISTRY } from "./widgets";

type IconComp = ComponentType<{ className?: string }>;

const ICON_MAP: Record<string, IconComp> = {
  ActivityIcon,
  AlertTriangleIcon,
  AnchorIcon,
  AwardIcon,
  BarChart3Icon,
  BombIcon,
  BookOpenIcon,
  BoxesIcon,
  BrainIcon,
  Building2Icon,
  BuildingIcon,
  CalculatorIcon,
  CalendarClockIcon,
  CandlestickChart,
  CandlestickIcon: CandlestickChart,
  CarIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClockIcon,
  CoinsIcon,
  CompassIcon,
  CpuIcon,
  DatabaseIcon,
  DollarSignIcon,
  DropletsIcon,
  EyeIcon,
  FactoryIcon,
  FileCheckIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FilterIcon,
  FlameIcon,
  GaugeIcon,
  GavelIcon,
  GitBranchIcon,
  GlobeIcon,
  GraduationCapIcon,
  HandIcon,
  HandshakeIcon,
  HeartIcon,
  HelpCircleIcon,
  HistoryIcon,
  InfoIcon,
  LandmarkIcon,
  LayersIcon,
  LeafIcon,
  LockIcon,
  NetworkIcon,
  QuoteIcon,
  RadioIcon,
  ScaleIcon,
  ScrollTextIcon,
  SearchIcon,
  ServerIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  ShuffleIcon,
  SkullIcon,
  SlidersIcon,
  SmartphoneIcon,
  TargetIcon,
  TreeDeciduousIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  TvIcon,
  UsersIcon,
  VoteIcon,
  WindIcon,
  ZapIcon,
};

function resolveIcon(name?: string, fallback: IconComp = BookOpenIcon): IconComp {
  if (!name) return fallback;
  return ICON_MAP[name] ?? fallback;
}

function safeJsonParse<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

const STREAMDOWN_COMPONENTS: Components = {
  p: ({ children }) => <ArticleParagraph>{children}</ArticleParagraph>,
  ul: ({ children }) => (
    <ul className="list-disc ps-5 space-y-1.5 text-sm sm:text-[15px] leading-relaxed text-foreground/90">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal ps-5 space-y-2.5 text-sm sm:text-[15px] leading-relaxed text-foreground/90">
      {children}
    </ol>
  ),
  table: ({ children }) => (
    <ArticleCard className="p-0 overflow-hidden">
      <Table density="comfortable" striped framed>
        {children}
      </Table>
    </ArticleCard>
  ),
  thead: ({ children }) => <Table.Header>{children}</Table.Header>,
  tbody: ({ children }) => <Table.Body>{children}</Table.Body>,
  tr: ({ children }) => <Table.Row>{children}</Table.Row>,
  th: ({ children }) => <Table.Head>{children}</Table.Head>,
  td: ({ children }) => <Table.Cell className="text-sm text-foreground/90">{children}</Table.Cell>,
  h3: ({ children }) => {
    const raw = typeof children === "string" ? children : String(children ?? "");
    const badgeMatch = raw.match(/^(\d+(?:\.\d+)*)\s+(.+)$/);
    if (badgeMatch) {
      return <ArticleSubheading badge={badgeMatch[1]} title={badgeMatch[2]} />;
    }
    return <ArticleSubheading title={raw} />;
  },
  img: ({ src, alt, title }) => (
    <ArticleImage
      src={typeof src === "string" ? src : ""}
      alt={alt ?? ""}
      caption={title ?? alt ?? undefined}
    />
  ),
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-border-strong pl-4 italic text-foreground/90">
      {children}
    </blockquote>
  ),
};

function InlineMarkdown({ content }: { content: string }) {
  return (
    <Streamdown mode="static" components={STREAMDOWN_COMPONENTS}>
      {content}
    </Streamdown>
  );
}

function CopyableArticleQuote({ quote, context }: { quote: string; context?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(quote);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <ArticleQuote quote={quote} context={context} onCopy={handleCopy} copied={copied} />
  );
}

interface PillarData {
  pillarNumber: number | string;
  title: string;
  badgeColor?: "blue" | "indigo" | "emerald" | "amber" | "red" | "slate" | "purple";
  body: string;
}

interface BarsData {
  eyebrow?: string;
  title?: string;
  max?: number;
  items: Array<{
    label: string;
    note?: string;
    value: number;
    valueLabel?: string;
    color?: "destructive" | "warning" | "default";
  }>;
}

interface TierCardItem {
  tier: string;
  badge: string;
  badgeVariant?: BadgeVariant;
  title: string;
  subtitle?: string;
  summary: string;
  footer?: string;
}

interface NumberedCardItem {
  tag: string;
  title: string;
  detail: string;
}

interface PollData {
  eyebrow?: string;
  question: string;
  options: Array<{ label: string; votes: number }>;
}

function ArticlePollBlock({ data }: { data: PollData }) {
  const [voted, setVoted] = useState<number | null>(null);
  const [counts, setCounts] = useState<number[]>(() => data.options.map((o) => o.votes));
  const total = counts.reduce((a, b) => a + b, 0) || 1;

  const handleVote = (idx: number) => {
    if (voted !== null) return;
    setVoted(idx);
    setCounts((prev) => prev.map((c, i) => (i === idx ? c + 1 : c)));
  };

  return (
    <ArticleCard className="space-y-3">
      <div className="space-y-1">
        {data.eyebrow && (
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
            <VoteIcon className="size-3.5" />
            <span>{data.eyebrow}</span>
          </div>
        )}
        <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
          {data.question}
        </h4>
      </div>
      <div className="space-y-2">
        {data.options.map((opt, idx) => {
          const pct = Math.round((counts[idx] / total) * 100);
          const isPicked = voted === idx;
          return (
            <button
              key={opt.label}
              type="button"
              onClick={() => handleVote(idx)}
              className="w-full text-left rounded-lg border border-border-subtle bg-muted/20 hover:bg-muted/40 transition-colors p-3 space-y-1.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                <span className={isPicked ? "font-semibold text-foreground" : "text-foreground/90"}>
                  {opt.label}
                </span>
                {voted !== null && (
                  <span className="font-mono text-xs tabular-nums text-muted-foreground shrink-0">
                    {pct}% ({counts[idx].toLocaleString("vi-VN")})
                  </span>
                )}
              </div>
              {voted !== null && (
                <Progress value={pct} color={isPicked ? "info" : undefined} size="sm" />
              )}
            </button>
          );
        })}
      </div>
      <div className="text-[11px] font-mono text-muted-foreground">
        {voted === null
          ? "Bấm một lựa chọn để xem tỷ lệ bình chọn"
          : `Tổng cộng ${total.toLocaleString("vi-VN")} lượt bình chọn`}
      </div>
    </ArticleCard>
  );
}

function DirectiveBlock({
  block,
  widgets,
}: {
  block: Extract<MarkdownBlogBlock, { type: "directive" }>;
  widgets: Record<string, ComponentType>;
}) {
  const { name, attrs, body } = block;

  switch (name) {
    case "epigraph":
      return (
        <ArticleEpigraph
          kicker={attrs.kicker ?? ""}
          icon={resolveIcon(attrs.icon, ScaleIcon)}
          themeColor={attrs.themeColor as MarkdownBlogThemeColor | undefined}
          quote={body}
          author={attrs.author}
          date={attrs.date}
        />
      );

    case "keyfacts": {
      const items = safeJsonParse<ArticleKeyFactItem[]>(body);
      if (!items) return null;
      return <ArticleKeyFacts items={items} />;
    }

    case "callout": {
      const variant = (attrs.variant as "info" | "warning" | "danger" | "default") || "info";
      return (
        <ArticleCallout
          variant={variant === "default" ? "info" : variant}
          title={attrs.title ?? ""}
          icon={resolveIcon(attrs.icon, AlertTriangleIcon)}
        >
          <Streamdown
            mode="static"
            components={{
              p: ({ children }) => <span>{children}</span>,
              ul: ({ children }) => (
                <ul className="list-disc ps-5 space-y-1.5 mt-2">{children}</ul>
              ),
              ol: ({ children }) => (
                <ol className="list-decimal ps-5 space-y-1.5 mt-2">{children}</ol>
              ),
            }}
          >
            {body}
          </Streamdown>
        </ArticleCallout>
      );
    }

    case "quote":
      return <CopyableArticleQuote quote={body} context={attrs.context} />;

    case "image":
      return (
        <ArticleImage
          src={attrs.src ?? ""}
          alt={attrs.alt ?? ""}
          caption={attrs.caption ?? body}
        />
      );

    case "pillars": {
      const pillars = safeJsonParse<PillarData[]>(body);
      if (!pillars) return null;
      return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {pillars.map((p) => (
            <ArticlePillarCard
              key={`${p.pillarNumber}-${p.title}`}
              pillarNumber={p.pillarNumber}
              title={p.title}
              badgeColor={p.badgeColor ?? "blue"}
            >
              {p.body}
            </ArticlePillarCard>
          ))}
        </div>
      );
    }

    case "bars": {
      const data = safeJsonParse<BarsData>(body);
      if (!data) return null;
      const maxVal = data.max ?? Math.max(...data.items.map((i) => i.value), 1);
      return (
        <ArticleCard className="space-y-4">
          {(data.eyebrow || data.title) && (
            <div className="space-y-1">
              {data.eyebrow && (
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                  {data.eyebrow}
                </div>
              )}
              {data.title && (
                <h4 className="font-serif text-lg font-semibold text-foreground">{data.title}</h4>
              )}
            </div>
          )}
          <div className="space-y-4 pt-1">
            {data.items.map((bar) => (
              <div key={bar.label} className="space-y-1.5">
                <Progress
                  value={(bar.value / maxVal) * 100}
                  color={bar.color === "destructive" ? "destructive" : "warning"}
                  size="md"
                  label={
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-medium text-foreground">{bar.label}</span>
                      {bar.note && (
                        <span className="text-xs font-normal text-muted-foreground">
                          ({bar.note})
                        </span>
                      )}
                    </span>
                  }
                  valueLabel={bar.valueLabel ?? `${bar.value} %`}
                />
              </div>
            ))}
          </div>
        </ArticleCard>
      );
    }

    case "tier-cards": {
      const items = safeJsonParse<TierCardItem[]>(body);
      if (!items) return null;
      return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {items.map((item) => (
            <Card key={item.tier} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-2xl font-bold text-muted-foreground/60 tabular-nums">
                    {item.tier}
                  </span>
                  <Badge variant={item.badgeVariant ?? "secondary"} size="sm">
                    {item.badge}
                  </Badge>
                </div>
                <div>
                  <h4 className="font-serif text-lg font-semibold text-foreground">{item.title}</h4>
                  {item.subtitle && (
                    <div className="font-mono text-xs text-muted-foreground mt-0.5">
                      {item.subtitle}
                    </div>
                  )}
                </div>
                <p className="text-sm leading-relaxed text-foreground/90 font-medium">
                  {item.summary}
                </p>
              </div>
              {item.footer && (
                <p className="text-xs leading-relaxed text-muted-foreground border-t border-border-subtle pt-3">
                  {item.footer}
                </p>
              )}
            </Card>
          ))}
        </div>
      );
    }

    case "numbered-cards": {
      const items = safeJsonParse<NumberedCardItem[]>(body);
      if (!items) return null;
      return (
        <div className="space-y-3">
          {items.map((item, index) => (
            <ArticleCard key={item.title} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-semibold text-bear">
                    0{index + 1}
                  </span>
                  <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
                    {item.title}
                  </h4>
                </div>
                <Badge variant="destructive" size="sm" className="font-mono">
                  {item.tag}
                </Badge>
              </div>
              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-foreground">
                {item.detail}
              </p>
            </ArticleCard>
          ))}
        </div>
      );
    }

    case "divider":
      return <ArticleDivider />;

    case "code":
      return (
        <ArticleCodeBlock
          code={body}
          title={attrs.title}
          language={attrs.language}
        />
      );

    case "mermaid":
      return (
        <MermaidDiagram
          chart={body}
          title={attrs.title}
          description={attrs.description}
        />
      );

    case "math":
      return (
        <LatexMath
          math={body}
          title={attrs.title}
          description={attrs.description}
        />
      );

    case "poll": {
      const data = safeJsonParse<PollData>(body);
      if (!data) return null;
      return <ArticlePollBlock data={data} />;
    }

    case "spec-grid": {
      const data = safeJsonParse<{ title?: string; columns?: 1 | 2; items: ArticleSpecItem[] }>(body);
      if (!data) return null;
      return <ArticleSpecGrid title={data.title} columns={data.columns} items={data.items} />;
    }

    case "step-timeline": {
      const data = safeJsonParse<{ title?: string; items: ArticleStepItem[] }>(body);
      if (!data) return null;
      return <ArticleStepTimeline title={data.title} items={data.items} />;
    }

    case "metric-bars": {
      const data = safeJsonParse<{ title?: string; subtitle?: string; items: ArticleMetricBarItem[] }>(body);
      if (!data) return null;
      return <ArticleMetricBars title={data.title} subtitle={data.subtitle} items={data.items} />;
    }

    case "comparison-split": {
      const data = safeJsonParse<{
        left: ArticleComparisonSide;
        right: ArticleComparisonSide;
      }>(body);
      if (!data) return null;
      return <ArticleComparisonSplit left={data.left} right={data.right} />;
    }

    case "widget": {
      const id = attrs.id || body.trim();
      const Widget = widgets[id];
      if (!Widget) return null;
      return <Widget />;
    }

    default:
      return <InlineMarkdown content={body} />;
  }
}

function renderBlocks(
  blocks: MarkdownBlogBlock[],
  widgets: Record<string, ComponentType>,
) {
  return blocks.map((block, idx) =>
    block.type === "markdown" ? (
      <InlineMarkdown key={`md-${idx}`} content={block.content} />
    ) : (
      <DirectiveBlock key={`dir-${block.name}-${idx}`} block={block} widgets={widgets} />
    ),
  );
}

export interface MarkdownBlogArticleProps {
  source: string;
  widgets?: Record<string, ComponentType>;
}

export function MarkdownBlogArticle({
  source,
  widgets = BLOG_WIDGET_REGISTRY,
}: MarkdownBlogArticleProps) {
  const parsed = useMemo(() => parseMarkdownBlog(source), [source]);

  const shellSections: BlogSectionItem[] = useMemo(() => {
    if (parsed.frontmatter.sections.length > 0) {
      return parsed.frontmatter.sections.map((s) => ({
        id: s.id,
        label: s.label,
        icon: resolveIcon(s.icon),
        cat: s.cat,
      }));
    }
    return parsed.sections.map((s) => ({
      id: s.id,
      label: s.title,
      icon: resolveIcon(s.icon),
      cat: s.cat,
    }));
  }, [parsed]);

  return (
    <BlogArticleShell
      sections={shellSections}
      themeColor={parsed.frontmatter.themeColor ?? "blue"}
      topicLabel={parsed.frontmatter.topicLabel}
      readTime={parsed.frontmatter.readTime}
    >
      {renderBlocks(parsed.introBlocks, widgets)}
      {parsed.sections.map((sec) => (
        <ArticleSection
          key={sec.id}
          id={sec.id}
          title={sec.title}
          subtitle={sec.subtitle}
          icon={resolveIcon(sec.icon)}
        >
          {renderBlocks(sec.blocks, widgets)}
        </ArticleSection>
      ))}
    </BlogArticleShell>
  );
}
