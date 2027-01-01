export function numOr(raw: string | number | null | undefined, fallback = 0): number {
  const n = typeof raw === "number" ? raw : Number.parseFloat(String(raw ?? ""));
  return Number.isFinite(n) ? n : fallback;
}

export function decimalPlaces(step: string | number): number {
  const s = String(step).trim();
  const dot = s.indexOf(".");
  if (dot < 0) return 0;
  return s.slice(dot + 1).replace(/0+$/, "").length;
}

export function roundToStep(value: number, step: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (!Number.isFinite(step) || step <= 0) return value;
  const decimals = Math.max(0, decimalPlaces(step));
  const rounded = Math.floor((value + 1e-12) / step) * step;
  return Number(rounded.toFixed(Math.min(decimals + 2, 8)));
}

export function snapVolume(vol: number, step: number, min: number, max: number): number {
  if (!Number.isFinite(vol) || vol <= 0 || step <= 0) return 0;
  const steps = Math.floor((vol + 1e-9) / step);
  const snapped = Number((steps * step).toFixed(Math.max(0, decimalPlaces(step))));
  if (snapped + 1e-9 < min) return 0;
  return Math.min(max, snapped);
}

/**
 * Sanitizes a decimal numeric input string, stripping all non-numeric characters
 * (blocking letters, `e`/`E`, signs) and preserving at most one decimal separator.
 */
export function sanitizeDecimalInput(raw: string, maxDecimals?: number): string {
  const normalized = raw.replace(/,/g, ".").replace(/[^0-9.]/g, "");
  if (!normalized) return "";
  const dotIdx = normalized.indexOf(".");
  if (dotIdx === -1) {
    return normalized;
  }
  const intPart = normalized.slice(0, dotIdx) || "0";
  let fracPart = normalized.slice(dotIdx + 1).replace(/\./g, "");
  if (typeof maxDecimals === "number" && maxDecimals >= 0) {
    fracPart = fracPart.slice(0, maxDecimals);
  }
  return `${intPart}.${fracPart}`;
}

/**
 * Sanitizes an integer numeric input string (strips non-digits and optionally clamps to max).
 */
export function sanitizeIntegerInput(raw: string, max?: number): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (typeof max === "number" && Number.isFinite(max)) {
    const n = Number(digits);
    if (n > max) return String(Math.floor(max));
  }
  return digits;
}
