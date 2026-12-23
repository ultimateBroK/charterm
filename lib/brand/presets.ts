/**
 * Brand presets for personal (non-commercial) product packaging.
 *
 * Chọn 1 id qua:
 *   PUBLIC_BRAND_ID=charterm        (client + metadata; fallback: NEXT_PUBLIC_BRAND_ID)
 *   DEFAULT_BRAND_ID=charterm       (server fallback)
 *
 * Xem docs/3-operations/branding-packaging.md để so sánh visual + gợi ý logo.
 */

export type BrandId =
  | "charterm"
  | "fx-desk"
  | "gridline"
  | "pulse-room"
  | "verdant"
  | "vertex-lab";

export type LogoMark =
  /** Emerald rounded square — current product default */
  | "emerald-tile"
  /** Abstract candle / bar mark */
  | "candle-bar"
  /** Minimal monogram letters in rounded square */
  | "monogram"
  /** Soft pulse / radar ring */
  | "pulse-ring"
  /** Leaf / growth node (personal lab vibe) */
  | "leaf-node"
  /** Geometric diamond / vertex */
  | "vertex";

export type BrandPreset = {
  id: BrandId;
  /** Short product name (sidebar, header) */
  name: string;
  /** Longer tagline for welcome / about */
  tagline: string;
  /** HTML <title> / og */
  title: string;
  description: string;
  /** Logo mark variant */
  mark: LogoMark;
  /** 1–2 letter monogram when mark=monogram */
  monogram: string;
  /** Tailwind gradient classes for mark fill */
  markFrom: string;
  markTo: string;
  /** Glow color (rgba) for soft brand light */
  glow: string;
  /** Accent hex for docs / Dockerfile labels */
  accent: string;
  /** Personal-use note shown in brand picker docs */
  vibe: string;
};

export const BRAND_PRESETS: Record<BrandId, BrandPreset> = {
  charterm: {
    id: "charterm",
    name: "Charterm",
    tagline: "Forex ICT/SMC · calendar · sessions · DeepSeek Flash",
    title: "Charterm · Research Desk",
    description:
      "Charterm: Institutional price action terminal, SMC quant & AI copilot",
    mark: "emerald-tile",
    monogram: "CT",
    markFrom: "from-emerald-400",
    markTo: "to-emerald-700",
    glow: "rgba(0, 223, 129, 0.65)",
    accent: "#00df81",
    vibe: "Terminal giao dịch Charterm — Caribbean Green & Dark Pine palette.",
  },
  "fx-desk": {
    id: "fx-desk",
    name: "FX Desk",
    tagline: "Personal trading desk · heuristic, not advice",
    title: "FX Desk · personal research lab",
    description:
      "Personal forex research desk with SMC tools and DeepSeek reasoning",
    mark: "candle-bar",
    monogram: "FX",
    markFrom: "from-teal-400",
    markTo: "to-cyan-800",
    glow: "rgba(45,212,191,0.65)",
    accent: "#2dd4bf",
    vibe: "Desk trader cá nhân — mark nến, tone teal/cyan, cảm giác terminal.",
  },
  gridline: {
    id: "gridline",
    name: "Gridline",
    tagline: "Levels · sessions · structure over noise",
    title: "Gridline · structure first",
    description:
      "Structure-first forex lab: levels, sessions, multi-TF SMC",
    mark: "monogram",
    monogram: "GL",
    markFrom: "from-slate-300",
    markTo: "to-slate-600",
    glow: "rgba(148,163,184,0.55)",
    accent: "#94a3b8",
    vibe: "Tối giản monochrome — logo monogram GL, phù hợp personal toolkit.",
  },
  "pulse-room": {
    id: "pulse-room",
    name: "Pulse Room",
    tagline: "Live sessions · killzones · silver bullet",
    title: "Pulse Room · session lab",
    description:
      "Session & killzone lab with DeepSeek Flash reasoning",
    mark: "pulse-ring",
    monogram: "PR",
    markFrom: "from-violet-400",
    markTo: "to-fuchsia-700",
    glow: "rgba(167,139,250,0.65)",
    accent: "#a78bfa",
    vibe: "Năng lượng session-based — ring pulse, tím/hồng, personal studio vibe.",
  },
  verdant: {
    id: "verdant",
    name: "Verdant",
    tagline: "Grow your process · education first",
    title: "Verdant · educational market lab",
    description:
      "Education-first market lab — heuristics, charts, DeepSeek reasoning",
    mark: "leaf-node",
    monogram: "VN",
    markFrom: "from-lime-400",
    markTo: "to-emerald-800",
    glow: "rgba(163,230,53,0.55)",
    accent: "#a3e635",
    vibe: "Personal growth / học tập — leaf mark, lime→emerald, soft & friendly.",
  },
  "vertex-lab": {
    id: "vertex-lab",
    name: "Vertex Lab",
    tagline: "Confluence · multi-TF · one clear bias",
    title: "Vertex Lab · confluence engine",
    description:
      "Confluence-focused personal lab: multi-TF SMC + DeepSeek max reasoning",
    mark: "vertex",
    monogram: "VX",
    markFrom: "from-sky-400",
    markTo: "to-indigo-700",
    glow: "rgba(56,189,248,0.6)",
    accent: "#38bdf8",
    vibe: "Kỹ thuật / confluence — diamond vertex, sky→indigo, sharp personal brand.",
  },
};

export const BRAND_IDS = Object.keys(BRAND_PRESETS) as BrandId[];

export const DEFAULT_BRAND_ID: BrandId = "charterm";

export function isBrandId(value: string): value is BrandId {
  return value in BRAND_PRESETS;
}

/**
 * Active brand: PUBLIC_BRAND_ID → NEXT_PUBLIC_BRAND_ID → DEFAULT_BRAND_ID → charterm.
 * Safe on both client and server (public env only).
 */
export function getActiveBrandId(): BrandId {
  const envObj = typeof process !== "undefined" ? process.env : undefined;
  const fromPublic =
    envObj?.PUBLIC_BRAND_ID?.trim() || envObj?.NEXT_PUBLIC_BRAND_ID?.trim();
  if (fromPublic === "chat-lab") return "charterm";
  if (fromPublic && isBrandId(fromPublic)) return fromPublic;

  const fromDefault = envObj?.DEFAULT_BRAND_ID?.trim();
  if (fromDefault === "chat-lab") return "charterm";
  if (fromDefault && isBrandId(fromDefault)) return fromDefault;

  return DEFAULT_BRAND_ID;
}

export function getBrand(id?: BrandId | string | null): BrandPreset {
  if (id && isBrandId(id)) return BRAND_PRESETS[id];
  return BRAND_PRESETS[getActiveBrandId()];
}

export function listBrandPresets(): BrandPreset[] {
  return BRAND_IDS.map((id) => BRAND_PRESETS[id]);
}
