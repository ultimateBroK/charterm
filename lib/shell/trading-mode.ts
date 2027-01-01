export type TradingMode = "prop" | "demo" | "exness";

export function detectTradingMode(
  pathname: string,
  searchStr?: string,
): TradingMode {
  if (pathname === "/exness") return "exness";
  if (pathname === "/demo") return "demo";
  if (pathname === "/portfolio" || pathname.startsWith("/portfolio/")) {
    const mode = new URLSearchParams(searchStr ?? "").get("mode");
    if (mode === "exness") return "exness";
    if (mode === "demo") return "demo";
  }
  return "prop";
}

export function normalizeModePathname(pathname: string): string {
  if (pathname === "/demo" || pathname === "/exness") return "/";
  return pathname || "/";
}

export function resolveModeAwareHref(href: string, mode: TradingMode): string {
  if (mode === "prop") return href;
  if (href === "/") return mode === "exness" ? "/exness" : "/demo";
  if (href === "/portfolio" || href.startsWith("/portfolio?")) {
    const [path, query = ""] = href.split("?");
    const params = new URLSearchParams(query);
    params.set("mode", mode);
    return `${path}?${params.toString()}`;
  }
  return href;
}
