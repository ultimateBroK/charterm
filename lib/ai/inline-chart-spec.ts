import type {
  CandleDatum,
  ChartBand,
  ChartLevel,
  ChartMarker,
} from "@/components/charts/candlestick-chart";

export type InlineChartLevelKind =
  | "buy"
  | "sell"
  | "sl"
  | "tp"
  | "entry"
  | "support"
  | "resistance"
  | "sweep"
  | "info";

export type InlineChartBandKind =
  | "buy"
  | "sell"
  | "fvg"
  | "ob"
  | "warn"
  | "info";

export type InlineChartReactionKind =
  | "sweep"
  | "reject"
  | "bounce"
  | "break"
  | "close"
  | "info";

export interface InlineChartLevelInput {
  price: number;
  label?: string;
  kind?: InlineChartLevelKind | string;
}

export interface InlineChartBandInput {
  top: number;
  bottom: number;
  label?: string;
  kind?: InlineChartBandKind | string;
}

export interface InlineChartReactionInput {
  price: number;
  label: string;
  kind?: InlineChartReactionKind | string;
  barOffset?: number;
}

export interface InlineChartStepInput {
  step: number;
  title: string;
  desc: string;
  highlightLevels?: number[];
  focusBand?: string;
}

export interface InlineChartSpec {
  symbol: string;
  tf: string;
  title?: string;
  levels: InlineChartLevelInput[];
  bands: InlineChartBandInput[];
  reactions: InlineChartReactionInput[];
  steps: InlineChartStepInput[];
}

export interface ResolvedReaction {
  barIndex: number;
  timeLabel: string;
  price: number;
  label: string;
  kind: string;
  color: string;
  /** True when barIndex was inferred from price proximity rather than an explicit barOffset. */
  approximate?: boolean;
}

const CURRENT_PRICE_LABELS = new Set([
  "gia",
  "giá",
  "gia hien tai",
  "giá hiện tại",
  "gia dong",
  "giá đóng",
  "gia live",
  "giá live",
  "gia market",
  "giá market",
  "current",
  "current price",
  "price",
  "last",
  "last close",
  "live",
  "live price",
  "spot",
  "mark",
]);

/** True when a level label represents the current/live spot price already injected by the UI. */
export function isCurrentPriceLabel(label?: string): boolean {
  if (!label) return false;
  const normalized = label
    .trim()
    .toLowerCase()
    .replace(/[:\-–—_]+$/g, "")
    .replace(/\s+/g, " ");
  return CURRENT_PRICE_LABELS.has(normalized);
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function normalizeSymbol(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().toUpperCase().replace(/[^A-Z0-9._-]/g, "");
}

function normalizeTf(raw: unknown): string {
  if (typeof raw !== "string" || raw.trim() === "") return "m15";
  return raw.trim().toLowerCase();
}

/**
 * Parses an inline ```chart JSON spec emitted by the assistant.
 * Returns null while JSON is incomplete during streaming or invalid.
 */
export function parseInlineChartSpec(raw: string): InlineChartSpec | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object") return null;
  const obj = parsed as Record<string, unknown>;
  const symbol = normalizeSymbol(obj.symbol);
  if (!symbol) return null;

  const tf = normalizeTf(obj.tf ?? obj.timeframe);
  const title =
    typeof obj.title === "string" && obj.title.trim() ? obj.title.trim() : undefined;

  const levels: InlineChartLevelInput[] = [];
  if (Array.isArray(obj.levels)) {
    for (const item of obj.levels.slice(0, 8)) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const price = toFiniteNumber(rec.price ?? rec.y);
      if (price === null || price <= 0) continue;
      levels.push({
        price,
        label: typeof rec.label === "string" ? rec.label.trim() : undefined,
        kind: typeof rec.kind === "string" ? rec.kind.trim().toLowerCase() : undefined,
      });
    }
  }

  const bands: InlineChartBandInput[] = [];
  if (Array.isArray(obj.bands)) {
    for (const item of obj.bands.slice(0, 4)) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const a = toFiniteNumber(rec.top ?? rec.high);
      const b = toFiniteNumber(rec.bottom ?? rec.low);
      if (a === null || b === null || a <= 0 || b <= 0) continue;
      bands.push({
        top: Math.max(a, b),
        bottom: Math.min(a, b),
        label: typeof rec.label === "string" ? rec.label.trim() : undefined,
        kind: typeof rec.kind === "string" ? rec.kind.trim().toLowerCase() : undefined,
      });
    }
  }

  const reactions: InlineChartReactionInput[] = [];
  if (Array.isArray(obj.reactions)) {
    for (const item of obj.reactions.slice(0, 5)) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const price = toFiniteNumber(rec.price);
      const label = typeof rec.label === "string" ? rec.label.trim() : "";
      if (price === null || price <= 0 || !label) continue;
      const offset = toFiniteNumber(rec.barOffset);
      reactions.push({
        price,
        label,
        kind: typeof rec.kind === "string" ? rec.kind.trim().toLowerCase() : "info",
        barOffset: offset !== null ? Math.trunc(offset) : undefined,
      });
    }
  }

  const steps: InlineChartStepInput[] = [];
  if (Array.isArray(obj.steps)) {
    for (const [idx, item] of obj.steps.slice(0, 5).entries()) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const titleVal = typeof rec.title === "string" ? rec.title.trim() : "";
      const descVal = typeof rec.desc === "string" ? rec.desc.trim() : "";
      if (!titleVal) continue;
      const stepNum = toFiniteNumber(rec.step);
      const highlightLevels = Array.isArray(rec.highlightLevels)
        ? rec.highlightLevels
            .map(toFiniteNumber)
            .filter((n): n is number => n !== null && n > 0)
        : undefined;
      steps.push({
        step: stepNum !== null ? Math.trunc(stepNum) : idx + 1,
        title: titleVal,
        desc: descVal,
        highlightLevels,
        focusBand:
          typeof rec.focusBand === "string" && rec.focusBand.trim()
            ? rec.focusBand.trim()
            : undefined,
      });
    }
  }

  return { symbol, tf, title, levels, bands, reactions, steps };
}

export function levelColorForKind(kind?: string): string {
  switch (kind) {
    case "sell":
    case "sl":
    case "resistance":
    case "bear":
    case "reject":
      return "destructive";
    case "buy":
    case "tp":
    case "support":
    case "bull":
    case "bounce":
      return "success";
    case "sweep":
    case "warn":
    case "warning":
      return "warning";
    case "entry":
    case "primary":
      return "primary";
    case "fvg":
    case "info":
      return "info";
    default:
      return "primary";
  }
}

export function bandColorForKind(kind?: string): string {
  switch (kind) {
    case "sell":
    case "bear":
    case "supply":
      return "destructive";
    case "buy":
    case "bull":
    case "demand":
      return "success";
    case "warn":
    case "warning":
      return "warning";
    default:
      return "info";
  }
}

function levelPriority(kind?: string): number {
  switch (kind) {
    case "entry":
    case "buy":
    case "sell":
      return 5;
    case "sl":
      return 4;
    case "tp":
      return 3;
    case "sweep":
      return 2;
    default:
      return 1;
  }
}

function compactLevelLabel(label: string | undefined, price: number): string {
  if (!label) return String(price);
  const short = label.length > 18 ? `${label.slice(0, 17)}…` : label;
  return `${short}: ${price}`;
}

/** Computes padded Y-axis domain around candles and active overlays for clean readability. */
export function computeSmartYDomain(
  candles: CandleDatum[],
  levels: InlineChartLevelInput[],
  bands: InlineChartBandInput[],
  fitOverlays: boolean,
): [number, number] | undefined {
  if (candles.length === 0) return undefined;

  let min = Infinity;
  let max = -Infinity;
  for (const c of candles) {
    if (c.low < min) min = c.low;
    if (c.high > max) max = c.high;
  }

  if (fitOverlays) {
    for (const l of levels) {
      if (l.price < min) min = l.price;
      if (l.price > max) max = l.price;
    }
    for (const b of bands) {
      if (b.bottom < min) min = b.bottom;
      if (b.top > max) max = b.top;
    }
  }

  if (!Number.isFinite(min) || !Number.isFinite(max)) return undefined;
  const span = max - min;
  const pad = span > 0 ? span * 0.14 : Math.abs(min) * 0.005 || 1;
  return [min - pad, max + pad];
}

/**
 * Maps parsed inline chart spec levels/bands to CandlestickChart overlay props,
 * suppressing colliding right-edge labels when two price levels sit too close vertically.
 */
export function mapSpecToChartOverlays(
  spec: Pick<InlineChartSpec, "levels" | "bands">,
  options?: { yDomain?: [number, number]; hideAllLabels?: boolean },
): {
  levels: ChartLevel[];
  bands: ChartBand[];
} {
  const span =
    options?.yDomain && options.yDomain[1] > options.yDomain[0]
      ? options.yDomain[1] - options.yDomain[0]
      : 0;
  const minGap = span > 0 ? span * 0.11 : 0;

  // Decide which levels get an on-canvas label based on priority + vertical separation
  const labelVisible = new Set<number>();
  if (!options?.hideAllLabels) {
    const order = spec.levels
      .map((l, idx) => ({ idx, price: l.price, priority: levelPriority(l.kind) }))
      .sort((a, b) => b.priority - a.priority);

    const placedPrices: number[] = [];
    for (const item of order) {
      const collides =
        minGap > 0 && placedPrices.some((p) => Math.abs(p - item.price) < minGap);
      if (!collides) {
        labelVisible.add(item.idx);
        placedPrices.push(item.price);
      }
    }
  }

  const levels: ChartLevel[] = spec.levels.map((l, idx) => {
    const isSolid = l.kind === "entry" || l.kind === "buy" || l.kind === "sell";
    return {
      price: l.price,
      label: compactLevelLabel(l.label, l.price),
      color: levelColorForKind(l.kind),
      dashed: !isSolid,
      showLabel: labelVisible.has(idx),
    };
  });

  const bands: ChartBand[] = spec.bands.map((b) => ({
    top: b.top,
    bottom: b.bottom,
    label: b.label,
    color: bandColorForKind(b.kind),
    opacity: 0.15,
  }));

  return { levels, bands };
}

/** Finds the candle bar index where a price reaction occurred. */
function findReactionBarIndex(
  candles: CandleDatum[],
  reaction: InlineChartReactionInput,
): number {
  const n = candles.length;
  if (n === 0) return -1;

  if (typeof reaction.barOffset === "number") {
    const idx = n - 1 + reaction.barOffset;
    if (idx >= 0 && idx < n) return idx;
  }

  const isLowSide =
    reaction.kind === "sweep" ||
    reaction.kind === "bounce" ||
    reaction.kind === "support";
  const isHighSide = reaction.kind === "reject" || reaction.kind === "resistance";

  let bestIdx = n - 1;
  let bestDist = Infinity;
  // Search recent 90% of visible bars so reaction points to recent structure
  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const ref = isLowSide
      ? c.low
      : isHighSide
        ? c.high
        : Math.abs(c.high - reaction.price) < Math.abs(c.low - reaction.price)
          ? c.high
          : c.low;
    const dist = Math.abs(ref - reaction.price);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/** Resolves explicit AI reactions (or auto-detects key touches) into bar markers. */
export function resolveReactionMarkers(
  candles: CandleDatum[],
  spec: InlineChartSpec,
): { markers: ChartMarker[]; resolved: ResolvedReaction[] } {
  if (candles.length === 0) return { markers: [], resolved: [] };

  const sourceReactions: InlineChartReactionInput[] =
    spec.reactions.length > 0
      ? spec.reactions
      : spec.levels
          .filter(
            (l) =>
              l.kind === "sweep" ||
              l.kind === "resistance" ||
              l.kind === "support",
          )
          .slice(0, 2)
          .map((l) => ({
            price: l.price,
            label: l.label ?? `Phản ứng ${l.price}`,
            kind: l.kind ?? "info",
          }));

  const resolved: ResolvedReaction[] = [];

  for (const r of sourceReactions) {
    const hasExplicitOffset = typeof r.barOffset === "number";
    const idx = findReactionBarIndex(candles, r);
    if (idx < 0 || idx >= candles.length) continue;
    const bar = candles[idx]!;
    resolved.push({
      barIndex: idx,
      timeLabel: bar.t,
      price: r.price,
      label: r.label,
      kind: r.kind ?? "info",
      color: levelColorForKind(r.kind),
      approximate: !hasExplicitOffset,
    });
  }

  const markers: ChartMarker[] = resolved.map((r, i) => ({
    index: r.barIndex,
    label: `${i + 1}. ${r.label.length > 20 ? `${r.label.slice(0, 19)}…` : r.label}`,
    color: r.color,
    dashed: true,
  }));

  return { markers, resolved };
}

/**
 * Ensures every chart has step-by-step progressive steps (either from AI spec
 * or synthesized cleanly from reactions → bands → levels).
 */
export function resolveChartSteps(
  spec: InlineChartSpec,
  resolvedReactions: ResolvedReaction[],
): InlineChartStepInput[] {
  if (spec.steps.length > 0) return spec.steps;

  const derived: InlineChartStepInput[] = [];
  const reactionPrices = resolvedReactions.map((r) => r.price);
  const sweepOrStructural = spec.levels
    .filter((l) => l.kind === "sweep" || l.kind === "resistance" || l.kind === "support")
    .map((l) => l.price);

  if (resolvedReactions.length > 0 || sweepOrStructural.length > 0) {
    const firstNote =
      resolvedReactions[0]?.label ??
      spec.levels.find((l) => l.kind === "sweep")?.label ??
      "Cấu trúc & phản ứng giá gần nhất";
    derived.push({
      step: 1,
      title: "Phản ứng cấu trúc",
      desc: firstNote,
      highlightLevels: [...new Set([...reactionPrices, ...sweepOrStructural])],
    });
  }

  if (spec.bands.length > 0) {
    const bandLabels = spec.bands
      .map((b) => `${b.label ?? "Vùng"} (${b.bottom}–${b.top})`)
      .join(", ");
    derived.push({
      step: derived.length + 1,
      title: "Vùng S/R chờ phản ứng",
      desc: bandLabels,
      focusBand: spec.bands[0]?.label,
      highlightLevels: spec.levels
        .filter((l) => l.kind === "entry" || l.kind === "buy" || l.kind === "sell")
        .map((l) => l.price),
    });
  }

  if (spec.levels.length > 0) {
    const planSummary = spec.levels
      .filter((l) => l.kind === "entry" || l.kind === "buy" || l.kind === "sell" || l.kind === "sl" || l.kind === "tp")
      .map((l) => `${l.label ?? l.kind}: ${l.price}`)
      .join(", ");
    derived.push({
      step: derived.length + 1,
      title: "Kế hoạch Entry / SL / TP",
      desc: planSummary || "Mốc kích hoạt & quản trị rủi ro",
      highlightLevels: spec.levels.map((l) => l.price),
    });
  }

  return derived;
}
