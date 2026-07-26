import { z } from "zod";
import { ToolUISurfaceSchema } from "../shared/schema";

export const SerializableLinkPreviewSchema = ToolUISurfaceSchema.extend({
  href: z.string().url(),
  title: z.string().min(1),
  description: z.string().optional(),
  siteName: z.string().optional(),
  symbol: z.string().optional(),
  category: z.enum(["technical", "fundamental"]).optional(),
  publishedAt: z.string().optional(),
  imageUrl: z.string().url().optional(),
  faviconUrl: z.string().url().optional(),
});

export type SerializableLinkPreview = z.infer<typeof SerializableLinkPreviewSchema>;

export const SerializableLinkPreviewListSchema = ToolUISurfaceSchema.extend({
  title: z.string().optional(),
  totalCount: z.number().optional(),
  articles: z.array(SerializableLinkPreviewSchema),
});

export type SerializableLinkPreviewList = z.infer<
  typeof SerializableLinkPreviewListSchema
>;

export function parseSerializableLinkPreviewList(
  input: unknown,
): SerializableLinkPreviewList {
  return SerializableLinkPreviewListSchema.parse(input);
}

export function safeParseSerializableLinkPreviewList(
  input: unknown,
): SerializableLinkPreviewList | null {
  const result = SerializableLinkPreviewListSchema.safeParse(input);
  return result.success ? result.data : null;
}
