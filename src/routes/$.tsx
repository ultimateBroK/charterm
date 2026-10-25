import { createFileRoute, redirect } from "@tanstack/react-router";

const REDIRECTS: Record<string, string> = {
  "/terminal": "/",
  "/analyze": "/",
  "/forecast": "/",
  "/overview": "/?tab=overview",
  "/watchlist": "/?tab=watchlist",
  "/sessions": "/macro",
  "/calendar": "/macro?tab=calendar",
  "/correlation": "/macro?tab=correlation",
  "/mt5": "/portfolio",
  "/backtest": "/portfolio?tab=backtest",
  "/journal": "/portfolio?tab=backtest",
  "/knowledge": "/",
  "/blog": "/",
  "/academy": "/",
  "/zen": "/",
};

export const Route = createFileRoute("/$")({
  beforeLoad: ({ params, location }) => {
    const fullPath = `/${params._splat || ""}`;
    const dest = REDIRECTS[fullPath] || REDIRECTS[location.pathname];
    if (dest) {
      throw redirect({ href: dest, statusCode: 308 });
    }
  },
  component: NotFoundComponent,
});

function NotFoundComponent() {
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-4 bg-background text-foreground">
      <h1 className="text-4xl font-bold font-mono">404</h1>
      <p className="text-muted-foreground text-sm">Trang không tồn tại.</p>
      <a
        href="/"
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
      >
        Về bàn làm việc
      </a>
    </div>
  );
}
