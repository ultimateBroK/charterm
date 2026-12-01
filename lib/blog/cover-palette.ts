export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface CoverPalette {
  dominant: string;
  secondary: string;
  accent: string;
  source: "image" | "fallback";
}

interface HslColor {
  h: number; // 0..360
  s: number; // 0..1
  l: number; // 0..1
}

interface HueBucket {
  count: number;
  weight: number;
  rSum: number;
  gSum: number;
  bSum: number;
  sSum: number;
  lSum: number;
}

const HUE_BUCKET_COUNT = 24;
const SAMPLE_SIZE = 36;

const FALLBACK_PALETTES: Record<string, Omit<CoverPalette, "source">> = {
  blue: {
    dominant: "#2563eb",
    secondary: "#0d9488",
    accent: "#3b82f6",
  },
  emerald: {
    dominant: "#059669",
    secondary: "#0284c7",
    accent: "#10b981",
  },
  amber: {
    dominant: "#d97706",
    secondary: "#b45309",
    accent: "#f59e0b",
  },
  red: {
    dominant: "#dc2626",
    secondary: "#9f1239",
    accent: "#ef4444",
  },
  indigo: {
    dominant: "#4f46e5",
    secondary: "#0891b2",
    accent: "#6366f1",
  },
  purple: {
    dominant: "#7c3aed",
    secondary: "#2563eb",
    accent: "#8b5cf6",
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsl(rRaw: number, gRaw: number, bRaw: number): HslColor {
  const r = rRaw / 255;
  const g = gRaw / 255;
  const b = bRaw / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h = 0;
  switch (max) {
    case r:
      h = (g - b) / d + (g < b ? 6 : 0);
      break;
    case g:
      h = (b - r) / d + 2;
      break;
    default:
      h = (r - g) / d + 4;
      break;
  }
  h *= 60;

  return { h, s, l };
}

function hslToRgb(h: number, s: number, l: number): RgbColor {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 1);
  const lig = clamp(l, 0, 1);

  if (sat === 0) {
    const v = Math.round(lig * 255);
    return { r: v, g: v, b: v };
  }

  const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
  const p = 2 * lig - q;

  const hue2rgb = (tInput: number) => {
    let t = tInput;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };

  const hk = hue / 360;
  return {
    r: Math.round(hue2rgb(hk + 1 / 3) * 255),
    g: Math.round(hue2rgb(hk) * 255),
    b: Math.round(hue2rgb(hk - 1 / 3) * 255),
  };
}

function circularHueDistance(h1: number, h2: number): number {
  const diff = Math.abs(h1 - h2) % 360;
  return diff > 180 ? 360 - diff : diff;
}

function createEmptyBucket(): HueBucket {
  return { count: 0, weight: 0, rSum: 0, gSum: 0, bSum: 0, sSum: 0, lSum: 0 };
}

function bucketAverageHsl(bucket: HueBucket): HslColor {
  const r = bucket.rSum / bucket.count;
  const g = bucket.gSum / bucket.count;
  const b = bucket.bSum / bucket.count;
  return rgbToHsl(r, g, b);
}

/**
 * Extracts dominant, secondary, and accent colors from an RGBA pixel buffer.
 * Returns null if the buffer has no usable non-transparent pixels.
 */
export function extractPaletteFromPixels(rgba: Uint8ClampedArray): CoverPalette | null {
  if (!rgba || rgba.length < 4) return null;

  const chromaticBuckets: HueBucket[] = Array.from(
    { length: HUE_BUCKET_COUNT },
    createEmptyBucket,
  );
  const neutralBucket = createEmptyBucket();
  let usablePixels = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a < 128) continue;

    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const hsl = rgbToHsl(r, g, b);

    // Filter out near-black and near-white margins so borders don't dominate
    if (hsl.l < 0.08 || hsl.l > 0.94) continue;

    usablePixels += 1;

    if (hsl.s < 0.12) {
      neutralBucket.count += 1;
      neutralBucket.weight += 1;
      neutralBucket.rSum += r;
      neutralBucket.gSum += g;
      neutralBucket.bSum += b;
      neutralBucket.sSum += hsl.s;
      neutralBucket.lSum += hsl.l;
      continue;
    }

    const bucketIndex = Math.floor((hsl.h / 360) * HUE_BUCKET_COUNT) % HUE_BUCKET_COUNT;
    const bucket = chromaticBuckets[bucketIndex];
    const score = 1 + hsl.s * 2.2;

    bucket.count += 1;
    bucket.weight += score;
    bucket.rSum += r;
    bucket.gSum += g;
    bucket.bSum += b;
    bucket.sSum += hsl.s;
    bucket.lSum += hsl.l;
  }

  if (usablePixels === 0) return null;

  const populatedChromatic = chromaticBuckets.filter((b) => b.count > 0);
  const totalChromaticWeight = populatedChromatic.reduce((sum, b) => sum + b.weight, 0);

  // Pure monochrome / grayscale cover fallback
  if (populatedChromatic.length === 0 || totalChromaticWeight < neutralBucket.weight * 0.08) {
    if (neutralBucket.count === 0) return null;
    const avgL = clamp(neutralBucket.lSum / neutralBucket.count, 0.34, 0.58);
    const neutralAvg = bucketAverageHsl(neutralBucket);
    const domHex = rgbToHex(hslToRgb(neutralAvg.h, clamp(neutralAvg.s, 0.04, 0.12), avgL));
    const secHex = rgbToHex(hslToRgb((neutralAvg.h + 18) % 360, 0.08, clamp(avgL - 0.08, 0.28, 0.5)));
    const accHex = rgbToHex(hslToRgb(neutralAvg.h, 0.14, clamp(avgL + 0.08, 0.44, 0.62)));
    return {
      dominant: domHex,
      secondary: secHex,
      accent: accHex,
      source: "image",
    };
  }

  // Sort chromatic buckets by weighted score descending
  const sorted = [...populatedChromatic].sort((a, b) => b.weight - a.weight);
  const domBucket = sorted[0];
  const domHsl = bucketAverageHsl(domBucket);
  const dominantRgb = hslToRgb(
    domHsl.h,
    clamp(domHsl.s, 0.24, 0.72),
    clamp(domHsl.l, 0.32, 0.62),
  );

  // Secondary: highest-score bucket at least 35 degrees away in hue
  const secBucket = sorted.find(
    (b) => circularHueDistance(bucketAverageHsl(b).h, domHsl.h) >= 35,
  );
  const secHsl = secBucket
    ? bucketAverageHsl(secBucket)
    : { h: (domHsl.h + 28) % 360, s: domHsl.s * 0.85, l: domHsl.l };
  const secondaryRgb = hslToRgb(
    secHsl.h,
    clamp(secHsl.s, 0.22, 0.68),
    clamp(secHsl.l, 0.32, 0.62),
  );

  // Accent: highest-vibrancy bucket normalized for crisp legibility
  const accentBucket = [...populatedChromatic].sort((a, b) => {
    const ah = bucketAverageHsl(a);
    const bh = bucketAverageHsl(b);
    const aVib = ah.s * (1 - Math.abs(ah.l - 0.52)) * Math.log2(a.count + 1);
    const bVib = bh.s * (1 - Math.abs(bh.l - 0.52)) * Math.log2(b.count + 1);
    return bVib - aVib;
  })[0];
  const accHsl = bucketAverageHsl(accentBucket);
  const accentRgb = hslToRgb(
    accHsl.h,
    clamp(accHsl.s, 0.42, 0.78),
    clamp(accHsl.l, 0.46, 0.6),
  );

  return {
    dominant: rgbToHex(dominantRgb),
    secondary: rgbToHex(secondaryRgb),
    accent: rgbToHex(accentRgb),
    source: "image",
  };
}

export function getFallbackCoverPalette(themeColor?: string | null): CoverPalette {
  const base =
    (themeColor && FALLBACK_PALETTES[themeColor]) || FALLBACK_PALETTES.blue;
  return {
    ...base,
    source: "fallback",
  };
}

const paletteCache = new Map<string, CoverPalette>();

export function getCachedCoverPalette(src?: string | null): CoverPalette | null {
  if (!src) return null;
  return paletteCache.get(src) ?? null;
}

export async function extractCoverPaletteFromUrl(
  src: string,
): Promise<CoverPalette | null> {
  if (!src || typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }

  const cached = paletteCache.get(src);
  if (cached) return cached;

  return new Promise<CoverPalette | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";

    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = SAMPLE_SIZE;
        canvas.height = SAMPLE_SIZE;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
        const { data } = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
        const extracted = extractPaletteFromPixels(data);
        if (extracted) {
          paletteCache.set(src, extracted);
        }
        resolve(extracted);
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => resolve(null);
    img.src = src;
  });
}
