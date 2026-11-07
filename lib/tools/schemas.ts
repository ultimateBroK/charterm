import { z } from "zod";
import { supportedPairsHelp } from "@/lib/forex/instruments";

export const TimeframeSchema = z.enum([
  "m5",
  "m15",
  "m30",
  "h1",
  "h2",
  "h4",
  "d1",
]);

export type Timeframe = z.infer<typeof TimeframeSchema>;

export const ForexSymbolSchema = z
  .string()
  .describe(`Forex symbol. Supported: ${supportedPairsHelp()}`);
