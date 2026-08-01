import { SECTION_DIVIDER } from "./constants";
import { SYSTEM_CORE } from "./system-core";
import { SYSTEM_FORMATTING } from "./system-formatting";
import { SYSTEM_PHILOSOPHY } from "./system-philosophy";
import { SYSTEM_STRUCTURE } from "./system-structure";
import { SYSTEM_TRADING } from "./system-trading";

export { KILLZONES, MAX_TOOL_STEPS, TOOLS } from "./constants";
export { SYSTEM_CORE } from "./system-core";
export { SYSTEM_FORMATTING } from "./system-formatting";
export { SYSTEM_PHILOSOPHY } from "./system-philosophy";
export { SYSTEM_STRUCTURE } from "./system-structure";
export { SYSTEM_TRADING } from "./system-trading";

/**
 * System prompt hoàn chỉnh cho Chart Lab assistant.
 * Thứ tự: core (persona + routing) → trading (MT5 + Top-Down + template) → philosophy (triết lý)
 * → formatting (output rules) → structure (khung sườn response — đứng cuối để rule cấu trúc gần điểm sinh output nhất).
 * Giữ phần tĩnh này đứng TRƯỚC mọi nội dung động (timestamp, client system) để tận dụng prompt caching.
 */
export const SYSTEM_PROMPT = [
  SYSTEM_CORE,
  SYSTEM_TRADING,
  SYSTEM_PHILOSOPHY,
  SYSTEM_FORMATTING,
  SYSTEM_STRUCTURE,
].join(`\n\n${SECTION_DIVIDER}\n`);
