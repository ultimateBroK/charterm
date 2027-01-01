import { createFileRoute, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { DeskProviders } from "@/components/layout/desk-providers";
import { lazy, Suspense, useCallback, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { mapDemoSymbolBetweenMarkets, type GateDemoMarket } from "@/lib/gate/demo";
import {
  DemoContext,
  readStoredGateDemoMarket,
  saveStoredGateDemoMarket,
  useDemoSession,
} from "@/lib/gate/use-demo";
import { ExnessContext, useExnessSession } from "@/lib/exness/use-exness";
import { detectTradingMode } from "@/lib/shell/trading-mode";
import { isLocale, LOCALE_STORAGE_KEY, type Locale } from "@/lib/i18n";

// Keep the same mounted chart when switching between live and demo routes.
const TerminalCanvas = lazy(() =>
  import("@/components/panels/terminal-canvas").then(({ TerminalCanvas }) => ({ default: TerminalCanvas })),
);

function readClientLocale(): Locale | null {
  if (typeof document === "undefined") return null;
  try {
    const match = document.cookie.match(
      new RegExp(`(?:^|;\\s*)${LOCALE_STORAGE_KEY}=([^;]+)`),
    );
    const fromCookie = match?.[1] ? decodeURIComponent(match[1]) : null;
    if (isLocale(fromCookie)) return fromCookie;
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(stored) ? stored : null;
  } catch {
    return null;
  }
}

export const Route = createFileRoute("/_desk")({
  validateSearch: (search: Record<string, unknown>): Record<string, unknown> => search,
  loader: async () => {
    return { serverLocale: readClientLocale() };
  },
  component: DeskLayoutComponent,
});

function DeskLayoutComponent() {
  const { serverLocale } = Route.useLoaderData();
  const pathname = useLocation({ select: (location) => location.pathname });
  const search = useLocation({ select: (location) => location.searchStr });
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(search);
  const mode = detectTradingMode(pathname, search);
  const isDemo = mode === "demo";
  const isExness = mode === "exness";
  const isTerminal = pathname === "/" || pathname === "/demo" || pathname === "/exness";
  const [demoMarket, setDemoMarket] = useState<GateDemoMarket>(() =>
    readStoredGateDemoMarket(),
  );
  const rawSymbol = searchParams.get("symbol")?.trim().toUpperCase();
  const symbol =
    isDemo && !rawSymbol
      ? demoMarket === "futures"
        ? "XAU_USDT"
        : "XAUUSD"
      : rawSymbol || "XAUUSD";
  const effectiveDemoSymbol = isDemo
    ? mapDemoSymbolBetweenMarkets(symbol, demoMarket)
    : symbol;
  const handleDemoMarketChange = useCallback(
    (next: GateDemoMarket) => {
      saveStoredGateDemoMarket(next);
      setDemoMarket(next);
      const mapped = mapDemoSymbolBetweenMarkets(symbol, next);
      if (mapped !== symbol || !rawSymbol) {
        void navigate({
          to: ".",
          search: (prev) => ({ ...prev, symbol: mapped }),
        });
      }
    },
    [navigate, rawSymbol, symbol],
  );
  const demoSession = useDemoSession(
    effectiveDemoSymbol,
    isDemo,
    demoMarket,
    handleDemoMarketChange,
  );
  const exnessSession = useExnessSession(symbol, isExness);

  return (
    <DemoContext.Provider value={isDemo ? demoSession : null}>
      <ExnessContext.Provider value={isExness ? exnessSession : null}>
        <DeskProviders initialLocale={serverLocale ?? undefined}>
          {isTerminal ? (
            <Suspense fallback={<Skeleton className="min-h-0 w-full flex-1" />}>
              <TerminalCanvas />
            </Suspense>
          ) : null}
          <Outlet />
        </DeskProviders>
      </ExnessContext.Provider>
    </DemoContext.Provider>
  );
}
