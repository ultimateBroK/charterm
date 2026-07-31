import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";
import { DotMatrix } from "@/components/assistant-ui/dot-matrix";

import {
  DEFAULT_DOT_PATTERN,
  PATTERN_TO_STATE,
  type DotMatrixPatternId,
} from "./patterns";

export type DotMatrixCoreProps = {
  pattern?: DotMatrixPatternId;
  className?: string;
  label?: string;
  /** Kích thước px (ghi đè size-4 mặc định của DotMatrix) */
  size?: number;
};

/**
 * Wrapper tương thích trên component `@assistant-ui/dot-matrix` chính thức.
 * Giữ nguyên API cũ (pattern/size/label) để không phải sửa các call-site.
 */
export function DotMatrixCore({
  pattern = DEFAULT_DOT_PATTERN,
  className,
  label = "Loading",
  size = 28,
}: DotMatrixCoreProps) {
  return (
    <DotMatrix
      state={PATTERN_TO_STATE[pattern] ?? "loading"}
      label={label}
      className={cn("text-bull", className)}
      style={{ width: size, height: size } as CSSProperties}
    />
  );
}
