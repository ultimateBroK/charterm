export const COLOR_PALETTE_IDS = [
  "emerald_crimson",
  "emerald_amber",
  "emerald_gold_red",
  "deep_emerald_red",
] as const;

export type ColorPaletteId = (typeof COLOR_PALETTE_IDS)[number];

export const DEFAULT_COLOR_PALETTE: ColorPaletteId = "emerald_crimson";

export const COLOR_PALETTE_ATTR = "data-palette";

export type ColorPaletteMeta = {
  id: ColorPaletteId;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  isDefault?: boolean;
  /** Preview & chart tokens for dark OLED mode */
  dark: {
    background: string;
    bull: string;
    bear: string;
    amber: string;
    text: string;
  };
  /** Preview tokens for light bone-paper mode */
  light: {
    background: string;
    bull: string;
    bear: string;
    amber: string;
    text: string;
  };
};

export const COLOR_PALETTES: Record<ColorPaletteId, ColorPaletteMeta> = {
  emerald_crimson: {
    id: "emerald_crimson",
    labelVi: "Emerald & Crimson",
    labelEn: "Emerald & Crimson",
    descVi: "Xanh ngọc & đỏ thẫm, nhấn hổ phách nhẹ trên nền OLED đen",
    descEn: "Rich emerald & crimson with soft amber key levels on pure OLED",
    isDefault: true,
    dark: {
      background: "#000000",
      bull: "#10b981",
      bear: "#f03e5e",
      amber: "#f2b041",
      text: "#fafafa",
    },
    light: {
      background: "#edf1f5",
      bull: "#16a34a",
      bear: "#dc2626",
      amber: "#b45309",
      text: "#0f172a",
    },
  },
  emerald_amber: {
    id: "emerald_amber",
    labelVi: "Emerald & Amber",
    labelEn: "Emerald & Amber",
    descVi: "Xanh ngọc, cam hổ phách & trắng sắc nét trên nền OLED đen",
    descEn: "Emerald, orange/amber & crisp white on pure OLED",
    dark: {
      background: "#000000",
      bull: "#10b981",
      bear: "#f97316",
      amber: "#f5a623",
      text: "#fafafa",
    },
    light: {
      background: "#edf1f5",
      bull: "#059669",
      bear: "#c2410c",
      amber: "#b45309",
      text: "#0f172a",
    },
  },
  emerald_gold_red: {
    id: "emerald_gold_red",
    labelVi: "Emerald & Gold",
    labelEn: "Emerald & Gold",
    descVi: "Xanh ngọc, vàng kim đậm & đỏ trên nền OLED đen",
    descEn: "Emerald, rich gold & red on pure OLED",
    dark: {
      background: "#000000",
      bull: "#10b981",
      bear: "#ef4444",
      amber: "#e6b830",
      text: "#fafafa",
    },
    light: {
      background: "#edf1f5",
      bull: "#059669",
      bear: "#dc2626",
      amber: "#a16207",
      text: "#0f172a",
    },
  },
  deep_emerald_red: {
    id: "deep_emerald_red",
    labelVi: "Deep Emerald & Red",
    labelEn: "Deep Emerald & Red",
    descVi: "Xanh ngọc sâu, đỏ tươi & trắng tinh trên nền OLED đen",
    descEn: "Deep emerald, bright red & pure white on pure OLED",
    dark: {
      background: "#000000",
      bull: "#059669",
      bear: "#ff3b3b",
      amber: "#ffffff",
      text: "#ffffff",
    },
    light: {
      background: "#edf1f5",
      bull: "#047857",
      bear: "#dc2626",
      amber: "#334155",
      text: "#09090b",
    },
  },
};

export function isColorPaletteId(raw: unknown): raw is ColorPaletteId {
  return (
    raw === "emerald_crimson" ||
    raw === "emerald_amber" ||
    raw === "emerald_gold_red" ||
    raw === "deep_emerald_red"
  );
}

export function normalizeColorPalette(raw?: unknown): ColorPaletteId {
  if (isColorPaletteId(raw)) return raw;
  return DEFAULT_COLOR_PALETTE;
}

export function applyColorPaletteToDom(palette: ColorPaletteId): void {
  if (typeof document === "undefined") return;
  const normalized = normalizeColorPalette(palette);
  document.documentElement.setAttribute(COLOR_PALETTE_ATTR, normalized);
}

export function readDomColorPalette(): ColorPaletteId {
  if (typeof document === "undefined") return DEFAULT_COLOR_PALETTE;
  return normalizeColorPalette(
    document.documentElement.getAttribute(COLOR_PALETTE_ATTR),
  );
}
