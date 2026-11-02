import React from "react";
import { cn } from "@/lib/utils";

/**
 * Mapping các emoji trọng điểm của Desk Trader sang animation class tương ứng:
 * - Tín hiệu Lệnh: 🟢 BUY, 🔴 SELL, ⚡ Quick Verdict
 * - Xu hướng & Mục tiêu: 📈 TĂNG, 📉 GIẢM, 🎯 TARGET / POI
 * - Rủi ro & AI: ⚠️ CẢNH BÁO, 🤖 AI FORECAST
 */
export const EMOJI_ANIMATION_MAP: Record<string, string> = {
  "🟢": "anim-emoji-pulse-green",
  "🔴": "anim-emoji-pulse-red",
  "⚡": "anim-emoji-flash",
  "📈": "anim-emoji-up",
  "📉": "anim-emoji-down",
  "🎯": "anim-emoji-target",
  "⚠️": "anim-emoji-shake",
  "🤖": "anim-emoji-float",
};

// Regex bắt các emoji trọng điểm và huy hiệu Grounding Verified [✓]
const EMOJI_REGEX = /(\[✓\]|🟢|🔴|⚡|📈|📉|🎯|⚠️|🤖)/g;
/**
 * Component hiển thị 1 emoji có animation
 */
export function AnimatedEmoji({
  emoji,
  className,
}: {
  emoji: string;
  className?: string;
}) {
  const animClass = EMOJI_ANIMATION_MAP[emoji] ?? "anim-emoji-float";
  return (
    <span
      className={cn("anim-emoji", animClass, className)}
      role="img"
      aria-label={emoji}
    >
      {emoji}
    </span>
  );
}

/**
 * Tự động tìm emoji trong chuỗi text và bọc trong component AnimatedEmoji.
 */
export function enhanceTextWithAnimatedEmojis(text: string): React.ReactNode {
  if (!text || typeof text !== "string") return text;
  if (!EMOJI_REGEX.test(text)) return text;

  // Reset regex index
  EMOJI_REGEX.lastIndex = 0;
  const parts = text.split(EMOJI_REGEX);

  return parts.map((part, index) => {
    if (part === "[✓]") {
      return (
        <span
          key={`grounding-${index}`}
          className="inline-flex items-center gap-0.5 px-1 py-0.2 mx-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 select-none align-middle cursor-help"
          title="Financial Grounding Gate: Số liệu giá & rủi ro đã đối soát khớp dữ liệu MT5"
        >
          ✓
        </span>
      );
    }
    if (EMOJI_ANIMATION_MAP[part]) {
      return <AnimatedEmoji key={`emoji-${index}`} emoji={part} />;
    }
    return part;
  });
}

/**
 * Đệ quy nâng cấp các React children để tự động kích hoạt emoji động cho markdown text.
 */
export function enhanceChildrenWithAnimatedEmojis(
  children: React.ReactNode,
): React.ReactNode {
  if (!children) return children;

  if (typeof children === "string") {
    return enhanceTextWithAnimatedEmojis(children);
  }

  if (Array.isArray(children)) {
    return children.map((child, idx) => (
      <React.Fragment key={idx}>
        {enhanceChildrenWithAnimatedEmojis(child)}
      </React.Fragment>
    ));
  }

  if (React.isValidElement(children)) {
    // Không can thiệp vào code block hoặc thẻ kbd/pre
    const typeName = typeof children.type === "string" ? children.type : "";
    if (typeName === "code" || typeName === "pre" || typeName === "kbd") {
      return children;
    }

    const props = children.props as { children?: React.ReactNode };
    if (props && props.children) {
      return React.cloneElement(
        children,
        {},
        enhanceChildrenWithAnimatedEmojis(props.children),
      );
    }
  }

  return children;
}
