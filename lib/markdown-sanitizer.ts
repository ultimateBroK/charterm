import type React from "react";

/**
 * Cleans stray/orphan backticks in table cell strings.
 * E.g. "`RSI 40" -> "RSI 40"
 *      "ADX 26 (bear mạnh) -DI > +DI`" -> "ADX 26 (bear mạnh) -DI > +DI"
 */
export function cleanTableCellString(str: string): string {
  if (!str || !str.includes("`")) return str;

  const count = (str.match(/`/g) || []).length;
  // If count is odd, there is an unclosed/orphan backtick in this cell string
  if (count % 2 !== 0) {
    if (str.startsWith("`")) {
      str = str.slice(1);
    } else if (str.endsWith("`")) {
      str = str.slice(0, -1);
    } else {
      str = str.replace(/`/g, "");
    }
  }
  return str;
}

/**
 * Recursively cleans stray backticks from table cell children nodes.
 */
export function sanitizeTableCellChildren(
  children: React.ReactNode,
): React.ReactNode {
  if (!children) return children;
  if (typeof children === "string") {
    return cleanTableCellString(children);
  }
  if (Array.isArray(children)) {
    return children.map((child) =>
      typeof child === "string" ? cleanTableCellString(child) : child,
    );
  }
  return children;
}
