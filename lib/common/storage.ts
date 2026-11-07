/**
 * Safe JSON parser with typed fallback.
 * Prevents SyntaxError crashes from malformed or corrupt localStorage data.
 */
export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== "string") {
    return fallback;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
