import { createFileRoute, redirect } from "@tanstack/react-router";
import { NotFoundPage } from "@/components/shell/not-found-page";

const REDIRECTS: Record<string, string> = {
  "/terminal": "/",
  "/analyze": "/",
  "/forecast": "/",
  "/overview": "/",
  "/watchlist": "/",
  "/sessions": "/macro",
  "/calendar": "/macro?tab=calendar",
  "/correlation": "/macro?tab=correlation",
  "/mt5": "/portfolio",
  "/backtest": "/portfolio?tab=backtest",
  "/journal": "/portfolio?tab=backtest",
  "/knowledge": "/",
  "/blog": "/",
  "/academy": "/",
};

export const Route = createFileRoute("/$")({
  head: () => ({
    meta: [{ title: "404 — Không tìm thấy trang | Charterm" }],
  }),
  beforeLoad: ({ params, location }) => {
    const fullPath = `/${params._splat || ""}`;
    const dest = REDIRECTS[fullPath] || REDIRECTS[location.pathname];
    if (dest) {
      throw redirect({ href: dest, statusCode: 308 });
    }
  },
  component: NotFoundPage,
});
