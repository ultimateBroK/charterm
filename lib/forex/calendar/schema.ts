import { z } from "zod";

export const FfRawEventSchema = z.object({
  title: z.string(),
  country: z.string(),
  date: z.string(),
  impact: z.string(),
  forecast: z.string().optional().default(""),
  previous: z.string().optional().default(""),
  actual: z.string().optional(),
});

export type FfRawEvent = z.infer<typeof FfRawEventSchema>;

export const CalendarImpactSchema = z.enum([
  "high",
  "medium",
  "low",
  "holiday",
  "unknown",
]);

export type CalendarImpact = z.infer<typeof CalendarImpactSchema>;

export const CalendarEventSchema = z.object({
  title: z.string(),
  currency: z.string(),
  at: z.string(),
  impact: CalendarImpactSchema,
  forecast: z.string().optional(),
  previous: z.string().optional(),
  actual: z.string().optional(),
});

export type CalendarEvent = z.infer<typeof CalendarEventSchema>;

export function normalizeImpact(raw: string): CalendarImpact {
  const s = raw.trim().toLowerCase();
  if (s === "high") return "high";
  if (s === "medium" || s === "med") return "medium";
  if (s === "low") return "low";
  if (s === "holiday") return "holiday";
  return "unknown";
}

export function hasPendingRelease(events: CalendarEvent[]): boolean {
  const now = Date.now();
  return events.some((e) => {
    if (e.actual?.trim()) return false;
    const t = new Date(e.at).getTime();
    if (Number.isNaN(t)) return false;
    const elapsed = now - t;
    return elapsed >= 0 && elapsed <= 2 * 3600_000;
  });
}
