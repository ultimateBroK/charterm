/**
 * Academy — shared content schema.
 *
 * Every user-facing string is a `Localized` pair { en, vi }; the UI picks the
 * active language via `useI18n().locale`. All data lives in `lib/academy/*.ts`
 * chapter files (pure data, no components, no server-only imports) so the same
 * module can be consumed by server routes (generateMetadata / generateStaticParams)
 * and client pages.
 */

export type Localized = { en: string; vi: string };

/* ------------------------------------------------------------------ */
/* Indicators (interactive grid with category filter)                  */
/* ------------------------------------------------------------------ */

export type IndicatorCategory = "trend" | "momentum" | "volatility" | "volume";

export const INDICATOR_CATEGORIES: IndicatorCategory[] = [
  "trend",
  "momentum",
  "volatility",
  "volume",
];

export type Indicator = {
  id: string;
  name: Localized;
  category: IndicatorCategory;
  /** 1–2 sentence summary shown on the card. */
  summary: Localized;
  /** Optional math formula rendered in a mono block. */
  formula?: Localized;
  /** How to trade/read it. */
  usage: Localized;
  /** Common mistakes / limitations. */
  caution: Localized;
};

/* ------------------------------------------------------------------ */
/* SVG-illustrated candlestick patterns                                */
/* ------------------------------------------------------------------ */

export type CandlePatternId =
  | "marubozu"
  | "doji"
  | "spinning-top"
  | "hammer"
  | "inverted-hammer"
  | "hanging-man"
  | "shooting-star"
  | "bullish-engulfing"
  | "bearish-engulfing"
  | "piercing-line"
  | "dark-cloud-cover"
  | "morning-star"
  | "evening-star"
  | "harami"
  | "three-white-soldiers"
  | "three-black-crows";

/* ------------------------------------------------------------------ */
/* SVG-illustrated chart patterns                                      */
/* ------------------------------------------------------------------ */

export type ChartPatternId =
  | "head-shoulders"
  | "inverse-head-shoulders"
  | "double-top"
  | "double-bottom"
  | "triple-top"
  | "triple-bottom"
  | "ascending-triangle"
  | "descending-triangle"
  | "symmetrical-triangle"
  | "bull-flag"
  | "bear-flag"
  | "rising-wedge"
  | "falling-wedge"
  | "rectangle"
  | "cup-handle";

/* ------------------------------------------------------------------ */
/* Content blocks                                                      */
/* ------------------------------------------------------------------ */

export type TipTone = "info" | "warning" | "success";

export type AccordionItem = { title: Localized; body: Localized };

export type Block =
  | {
    type: "prose";
    /** Optional lead sentence rendered bolder than the rest. */
    lead?: Localized;
    /** Paragraphs separated by blank lines. */
    body: Localized;
  }
  | { type: "definition"; term: Localized; body: Localized }
  | {
    type: "list";
    ordered?: boolean;
    items: Localized[];
  }
  | { type: "formula"; label?: Localized; body: string }
  | { type: "table"; caption?: Localized; headers: Localized[]; rows: Localized[][] }
  | {
    type: "tip";
    tone: TipTone;
    title?: Localized;
    body: Localized;
  }
  | { type: "accordion"; items: AccordionItem[] }
  | {
    type: "candle";
    pattern: CandlePatternId;
    title: Localized;
    /** What the pattern means in plain words. */
    meaning: Localized;
    /** Trading note — where it matters, common failure. */
    note?: Localized;
  }
  | {
    type: "chart";
    pattern: ChartPatternId;
    title: Localized;
    /** What the pattern means / what it predicts. */
    meaning: Localized;
    /** Trading note. */
    note?: Localized;
  }
  | {
    type: "indicators";
    /** Filter preset the grid opens with; "all" = no preset. */
    preset?: IndicatorCategory | "all";
  };

/* ------------------------------------------------------------------ */
/* Chapter                                                             */
/* ------------------------------------------------------------------ */

export type Section = {
  /** Anchor id used by scroll-spy + sticky chips. */
  id: string;
  title: Localized;
  lead?: Localized;
  blocks: Block[];
};

export type Chapter = {
  /** Route segment: /academy/<slug>. Must be unique. */
  slug: string;
  /** Lucide icon key resolved by the UI (see ICON_MAP in academy components). */
  icon: string;
  title: Localized;
  tagline: Localized;
  sections: Section[];
};
