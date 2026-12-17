import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { I18nProvider } from "@/lib/i18n";
import { TooltipProvider } from "@/components/panelui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { CommandBar } from "@/components/shell/command-bar";
import { NavAnchor } from "@/components/shell/nav-anchor";
import { SettingsHeader } from "@/components/settings/settings-header";
import { DEFAULT_LAB_SETTINGS } from "@/lib/lab-settings";
import { SystemHealthPageContent } from "./system-health-page";
import type {
  DeviceSnapshot,
  HealthHistoryPoint,
  SystemHealthResponse,
  SystemHealthTab,
} from "@/lib/system/types";

const mockHealth: SystemHealthResponse = {
  host: {
    hostname: "charterm-workstation",
    osName: "Ubuntu 24.04 LTS",
    osPlatform: "linux",
    kernelVersion: "6.8.0-generic",
    arch: "x86_64",
    systemUptimeSecs: 86_400,
    serverUptimeSecs: 3_600,
  },
  cpu: {
    model: "AMD Ryzen 9 7950X",
    physicalCores: 16,
    logicalCores: 32,
    freqMhz: 4500,
    loadAvg1m: 1.42,
    loadAvg5m: 1.18,
    loadAvg15m: 0.95,
    breakdown: {
      usagePct: 18.4,
      userPct: 14.2,
      systemPct: 3.8,
      iowaitPct: 0.4,
      idlePct: 81.6,
    },
    perCorePct: [20, 15, 18, 22],
  },
  memory: {
    totalBytes: 64 * 1024 ** 3,
    usedBytes: 24 * 1024 ** 3,
    availableBytes: 40 * 1024 ** 3,
    cachedBytes: 12 * 1024 ** 3,
    buffersBytes: 1 * 1024 ** 3,
    usedPct: 37.5,
    swapTotalBytes: 8 * 1024 ** 3,
    swapUsedBytes: 0,
    swapPct: 0,
  },
  disks: [
    {
      device: "/dev/nvme0n1p2",
      mountPoint: "/",
      totalBytes: 1000 * 1024 ** 3,
      usedBytes: 420 * 1024 ** 3,
      availableBytes: 580 * 1024 ** 3,
      usedPct: 42.0,
    },
  ],
  databases: {
    mainDbBytes: 4 * 1024 ** 2,
    mainWalBytes: 512 * 1024,
    candleDbBytes: 128 * 1024 ** 2,
    candleWalBytes: 1024 ** 2,
    totalBytes: 133.5 * 1024 ** 2,
  },
  thermals: [{ label: "k10temp", zoneType: "Tctl", tempC: 54.2 }],
  batteries: [],
  network: [
    {
      name: "enp5s0",
      rxBytes: 1_500_000_000,
      txBytes: 420_000_000,
      rxBytesPerSec: 25_000,
      txBytesPerSec: 8_400,
      rxErrors: 0,
      txErrors: 0,
      rxDrops: 0,
      txDrops: 0,
    },
  ],
  score: 96,
  status: "healthy",
  alerts: [],
  services: {
    mainDb: { ok: true, sizeBytes: 4 * 1024 ** 2 },
    candleDb: { ok: true, totalCandles: 250_000, seriesCount: 42 },
    forexCache: { entries: 18, maxEntries: 512 },
    mt5: { connected: false, startupResolved: true, activeEndpoint: null },
    proprWs: { connected: true, trackedMarks: 12 },
    tts: { binaryReady: true, cachedClips: 4 },
    julia: { binaryReady: false, modelReady: false, cachedDecisions: 0 },
  },
  collectedAt: "2026-12-17T09:00:00.000Z",
};

const mockDevice: DeviceSnapshot = {
  userAgent: "Mozilla/5.0",
  browserName: "Chrome",
  osName: "Linux",
  platform: "Linux x86_64",
  language: "vi-VN",
  languages: ["vi-VN", "en-US"],
  timezone: "Asia/Ho_Chi_Minh",
  online: true,
  cookiesEnabled: true,
  hardwareConcurrency: 32,
  deviceMemoryGb: 8,
  maxTouchPoints: 0,
  pointerType: "fine",
  viewport: { width: 1440, height: 900 },
  screen: { width: 2560, height: 1440, availWidth: 2560, availHeight: 1400 },
  devicePixelRatio: 2,
  colorDepth: 24,
  colorGamut: "p3",
  prefersReducedMotion: false,
  prefersColorScheme: "dark",
  webgl2: {
    supported: true,
    vendor: "AMD",
    renderer: "Radeon RX 7900",
    maxTextureSize: 16384,
  },
  storage: { quotaBytes: 500 * 1024 ** 3, usageBytes: 42 * 1024 ** 2, usedPct: 0.0 },
  connection: { effectiveType: "4g", downlinkMbps: 100, rttMs: 12, saveData: false },
  battery: null,
  jsHeap: {
    usedBytes: 38 * 1024 ** 2,
    totalBytes: 64 * 1024 ** 2,
    limitBytes: 4096 * 1024 ** 2,
  },
};

const mockHistory: HealthHistoryPoint[] = [
  {
    tsLabel: "09:00:00",
    cpuPct: 16,
    userPct: 12,
    systemPct: 3.5,
    iowaitPct: 0.5,
    ramPct: 37,
    fps: 60,
    latencyMs: 4,
  },
  {
    tsLabel: "09:00:02",
    cpuPct: 18.4,
    userPct: 14.2,
    systemPct: 3.8,
    iowaitPct: 0.4,
    ramPct: 37.5,
    fps: 60,
    latencyMs: 3,
  },
];

function renderPage(
  locale: "vi" | "en",
  overrides?: {
    health?: SystemHealthResponse | null;
    device?: DeviceSnapshot;
    history?: HealthHistoryPoint[];
    loading?: boolean;
    fetching?: boolean;
    error?: string | null;
    activeTab?: SystemHealthTab;
    pollIntervalMs?: 2000 | 5000 | 0;
  },
) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderToString(
    <QueryClientProvider client={qc}>
      <TooltipProvider>
        <I18nProvider locale={locale}>
          <SystemHealthPageContent
            health={overrides?.health !== undefined ? overrides.health : mockHealth}
            device={overrides?.device ?? mockDevice}
            history={overrides?.history ?? mockHistory}
            fps={60}
            frameTimeMs={16.7}
            apiLatencyMs={3}
            loading={overrides?.loading ?? false}
            fetching={overrides?.fetching ?? false}
            error={overrides?.error ?? null}
            lastUpdatedAt={1_797_498_000_000}
            pollIntervalMs={overrides?.pollIntervalMs ?? 2000}
            onPollIntervalChange={() => {}}
            onRefetch={() => {}}
            activeTab={overrides?.activeTab}
          />
        </I18nProvider>
      </TooltipProvider>
    </QueryClientProvider>,
  ).replace(/<!--.*?-->/g, "");
}

describe("SystemHealthPage PanelUI compliance", () => {
  it("renders device identity, host metrics, and PanelUI slots in Vietnamese and English", () => {
    const viHtml = renderPage("vi");
    expect(viHtml).toContain("charterm-workstation");
    expect(viHtml).toContain("AMD Ryzen 9 7950X");
    expect(viHtml).toContain("Tổng quan");
    expect(viHtml).toContain('data-slot="tabs"');
    expect(viHtml).toContain('data-slot="badge"');

    const enHtml = renderPage("en");
    expect(enHtml).toContain("Current Device");
    expect(enHtml).toContain("System Health");
  });

  it("renders device, hardware, and services tabs cleanly via SSR", () => {
    const deviceHtml = renderPage("en", { activeTab: "device" });
    expect(deviceHtml).toContain("Radeon RX 7900");
    expect(deviceHtml).toContain("Asia/Ho_Chi_Minh");
    expect(deviceHtml).toContain("1440×900");

    const hardwareHtml = renderPage("en", { activeTab: "hardware" });
    expect(hardwareHtml).toContain("/dev/nvme0n1p2");
    expect(hardwareHtml).toContain("k10temp");
    expect(hardwareHtml).toContain("enp5s0");
    expect(hardwareHtml).toContain("charterm.sqlite");

    const servicesHtml = renderPage("en", { activeTab: "services" });
    expect(servicesHtml).toContain("MainDb");
    expect(servicesHtml).toContain("CandleDb");
    expect(servicesHtml).toContain("Mt5BackgroundWorker");
    expect(servicesHtml).toContain("ProprWsHub");
    expect(servicesHtml).toContain("JuliaManager");
  });

  it("handles null health, single-point history, and alert/error banners safely", () => {
    const loadingHtml = renderPage("en", {
      health: null,
      history: [],
      loading: true,
    });
    expect(loadingHtml).toContain("System Health");
    expect(loadingHtml).not.toContain('aria-label="CPU usage trend"');

    const singlePointHtml = renderPage("vi", {
      history: [mockHistory[0]!],
    });
    expect(singlePointHtml).toContain("charterm-workstation");
    expect(singlePointHtml).not.toContain("viewBox=\"0 0 100 40\"");

    const alertHtml = renderPage("vi", {
      health: {
        ...mockHealth,
        status: "degraded",
        score: 68,
        alerts: [
          {
            severity: "warning",
            code: "cpu_high",
            titleEn: "CPU pressure elevated",
            titleVi: "Tải CPU tăng cao",
            detailEn: "Sustained usage above 80%.",
            detailVi: "Mức sử dụng duy trì trên 80%.",
          },
        ],
      },
      error: "Request timeout",
    });
    expect(alertHtml).toContain('data-slot="alert"');
    expect(alertHtml).toContain("Tải CPU tăng cao");
    expect(alertHtml).toContain("Mức sử dụng duy trì trên 80%.");
    expect(alertHtml).toContain("Request timeout");
  });

  it("uses PanelUI components without hardcoded hex colors or Tailwind palette classes", () => {
    const files = [
      "components/system/system-health-page.tsx",
      "components/system/system-health-overview-tab.tsx",
      "components/system/system-health-device-tab.tsx",
      "components/system/system-health-hardware-tab.tsx",
      "components/system/system-health-services-tab.tsx",
    ];
    for (const f of files) {
      const src = readFileSync(join(process.cwd(), f), "utf8");
      expect(src).toContain("@/components/panelui/");
      expect(src).not.toMatch(
        /\b(?:bg|text|border|ring)-(emerald|rose|amber|zinc|slate|blue|red|green|sky|cyan|indigo|violet|purple)-[0-9]+/,
      );
      expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(src).not.toMatch(/\b(?:dark:)?border-white\//);
    }
  });
});

async function renderCommandBarAt(entry: string, locale: "en" | "vi") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRootRoute({
    component: () => (
      <QueryClientProvider client={qc}>
        <ThemeProvider defaultTheme="dark">
          <TooltipProvider>
            <I18nProvider locale={locale}>
              <CommandBar />
            </I18nProvider>
          </TooltipProvider>
        </ThemeProvider>
      </QueryClientProvider>
    ),
  });
  const router = createRouter({
    routeTree: root,
    history: createMemoryHistory({ initialEntries: [entry] }),
  });
  await router.load();
  return renderToString(<RouterProvider router={router} />).replace(/<!--.*?-->/g, "");
}

describe("System route shell integration", () => {
  it("renders System Health / Thiết bị & Hệ thống breadcrumb on /system instead of Terminal", async () => {
    const enHtml = await renderCommandBarAt("/system", "en");
    const enPage = enHtml.match(/<span\b[^>]*data-slot="breadcrumb-page"[^>]*>.*?<\/span>/)?.[0] ?? "";
    expect(enPage).toContain("System Health");
    expect(enPage).not.toContain("Terminal");
    expect(enHtml).toContain('href="/system"');

    const viHtml = await renderCommandBarAt("/system", "vi");
    const viPage = viHtml.match(/<span\b[^>]*data-slot="breadcrumb-page"[^>]*>.*?<\/span>/)?.[0] ?? "";
    expect(viPage).toContain("Thiết bị &amp; Hệ thống");
    expect(viPage).not.toContain("Terminal");
  });

  it("exposes /system navigation in CommandPalette and SettingsHeader", () => {
    const paletteSrc = readFileSync(
      join(process.cwd(), "components/terminal/command-palette.tsx"),
      "utf8",
    );
    expect(paletteSrc).toContain('"/system"');
    expect(paletteSrc).toContain("nav-system");

    const settingsHeaderSrc = readFileSync(
      join(process.cwd(), "components/settings/settings-header.tsx"),
      "utf8",
    );
    expect(settingsHeaderSrc).toContain('to="/system"');
    expect(settingsHeaderSrc).toContain("NavAnchor");
  });

  it("composes and fires onClick when NavAnchor is rendered inside RouterProvider", async () => {
    let clicked = 0;
    let capturedProps: Record<string, any> | null = null;

    function NavAnchorHarness() {
      const navEl = NavAnchor({
        to: "/system",
        onClick: () => {
          clicked += 1;
        },
        children: "System Health",
      }) as React.ReactElement<any>;
      const anchorEl =
        typeof navEl.type === "function"
          ? (navEl.type as (props: any) => React.ReactElement<any>)(navEl.props)
          : navEl;
      capturedProps = anchorEl.props;
      return anchorEl;
    }

    const root = createRootRoute({
      component: () => (
        <I18nProvider locale="en">
          <NavAnchorHarness />
          <SettingsHeader
            settings={DEFAULT_LAB_SETTINGS}
            onChange={() => {}}
            activeDeck="desk"
            searchQuery=""
            onSearchQueryChange={() => {}}
            onJumpToResult={() => {}}
            onClose={() => {}}
            isMobile={false}
          />
        </I18nProvider>
      ),
    });
    const router = createRouter({
      routeTree: root,
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    await router.load();
    const html = renderToString(<RouterProvider router={router} />).replace(/<!--.*?-->/g, "");

    expect(html).toContain('href="/system"');
    expect(html).toContain("System Health");
    expect(capturedProps).not.toBeNull();
    expect(capturedProps!.href).toBe("/system");
    expect(typeof capturedProps!.onClick).toBe("function");

    capturedProps!.onClick({
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    });
    expect(clicked).toBe(1);
  });
});
