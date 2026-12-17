import { describe, expect, it, spyOn } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { I18nProvider } from "@/lib/i18n";
import { TooltipProvider } from "@/components/panelui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { Button } from "@/components/panelui/button";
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
    expect(viHtml).toContain('data-amoled-cards="true"');
    expect(viHtml).toContain("lg:overflow-hidden");
    expect(viHtml).toContain('data-slot="tabs"');
    expect(viHtml).toContain('data-variant="segmented"');
    expect(viHtml).toContain("bg-primary/12");
    expect(viHtml).toContain('data-slot="badge"');

    const deskShellSrc = readFileSync(
      join(process.cwd(), "components/shell/desk-shell.tsx"),
      "utf8",
    );
    expect(deskShellSrc).toContain("isPortfolio || isSystem");

    const enHtml = renderPage("en");
    expect(enHtml).toContain("Device &amp; Services");
    expect(enHtml).toContain("System Health");
    // Memory Allocation PieChart center displays used RAM directly
    expect(enHtml).toContain("24.00 GB");
  });

  it("renders consolidated device+services and hardware tabs cleanly with rounded readouts via SSR", () => {
    const floatDevice: DeviceSnapshot = {
      ...mockDevice,
      devicePixelRatio: 1.100000023841858,
    };
    const deviceHtml = renderPage("en", { device: floatDevice, activeTab: "device" });
    expect(deviceHtml).toContain("Radeon RX 7900");
    expect(deviceHtml).toContain("Asia/Ho_Chi_Minh");
    expect(deviceHtml).toContain("1440×900");
    expect(deviceHtml).toContain("1.1x DPR");
    expect(deviceHtml).not.toContain("1.100000023841858");
    expect(deviceHtml).toContain("MainDb");
    expect(deviceHtml).toContain("CandleDb");
    expect(deviceHtml).toContain("Mt5BackgroundWorker");
    expect(deviceHtml).toContain("ProprWsHub");
    expect(deviceHtml).toContain("JuliaManager");

    const floatCpuHealth: SystemHealthResponse = {
      ...mockHealth,
      cpu: { ...mockHealth.cpu, freqMhz: 2411.7239166666673 },
    };
    const hardwareHtml = renderPage("en", { health: floatCpuHealth, activeTab: "hardware" });
    expect(hardwareHtml).toContain("/dev/nvme0n1p2");
    expect(hardwareHtml).toContain("k10temp");
    expect(hardwareHtml).toContain("enp5s0");
    expect(hardwareHtml).toContain("charterm.sqlite");
    expect(hardwareHtml).toContain("2412 MHz");
    expect(hardwareHtml).not.toContain("2411.7239166666673");
  });

  it("handles null health, single-point history, paused state, and deduplicated alert/error banners safely", () => {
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
    expect(singlePointHtml).toContain('aria-busy="true"');

    const pausedSingleHtml = renderPage("vi", {
      history: [mockHistory[0]!],
      pollIntervalMs: 0,
    });
    expect(pausedSingleHtml).toContain("Đã tạm dừng lấy mẫu (1/2)");
    expect(pausedSingleHtml).not.toContain('aria-busy="true"');
    expect(pausedSingleHtml).not.toContain("animate-ping");

    const pausedEnHtml = renderPage("en", {
      history: [mockHistory[0]!],
      pollIntervalMs: 0,
    });
    expect(pausedEnHtml).toContain("Polling paused (1/2)");
    expect(pausedEnHtml).not.toContain('aria-busy="true"');

    const errorOnlyHtml = renderPage("en", {
      health: { ...mockHealth, alerts: [] },
      error: "Connection refused",
    });
    expect(errorOnlyHtml).toContain("Connection refused");
    expect(errorOnlyHtml.match(/Connection refused/g)?.length).toBe(1);
    expect(errorOnlyHtml).not.toContain("View diagnostics");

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
    expect(alertHtml.match(/Request timeout/g)?.length).toBe(1);
    expect(alertHtml).toContain("Chi tiết chẩn đoán (1)");
  });

  it("displays unclamped thermal readout, numeric RangeMeter.Scale endpoints, Rust thresholds, and complete vi translations", () => {
    const hotHealth: SystemHealthResponse = {
      ...mockHealth,
      cpu: { ...mockHealth.cpu, breakdown: { ...mockHealth.cpu.breakdown, usagePct: 76 } },
      memory: { ...mockHealth.memory, usedPct: 78 },
      disks: [{ ...mockHealth.disks[0]!, usedPct: 83 }],
      thermals: [{ label: "nvme-composite", zoneType: "acpitz", tempC: 112.4 }],
      batteries: [{ name: "BAT0", status: "Charging", capacityPct: 88, powerWatts: 42.5 }],
    };

    const overviewHtml = renderPage("vi", { health: hotHealth, activeTab: "overview" });
    expect(overviewHtml).toContain("Tải 1.42");
    expect(overviewHtml).toContain("112.4°C");
    expect(overviewHtml).toContain("<span>20°C</span><span>105°C</span>");
    expect(overviewHtml).toContain("<span>0%</span><span>100%</span>");
    expect(overviewHtml).toContain("32T");
    expect(overviewHtml).toContain("nvme-composite");
    // RAM at 78% (< 80% Rust threshold) must be success, Disk at 83% (< 85%) must be success
    const ramCardBadge = overviewHtml.match(/Bộ nhớ RAM.*?data-slot="badge"[^>]*data-variant="([^"]+)"/)?.[1];
    expect(ramCardBadge).toBe("success");
    const diskKpiBadge = overviewHtml.match(/Ổ đĩa &amp; SQLite.*?data-slot="badge"[^>]*data-variant="([^"]+)"/)?.[1];
    expect(diskKpiBadge).toBe("success");

    const coldHtml = renderPage("en", {
      health: {
        ...hotHealth,
        thermals: [{ label: "chilled-sensor", zoneType: "ambient", tempC: 14.5 }],
      },
      activeTab: "overview",
    });
    expect(coldHtml).toContain("14.5°C");

    const deviceViHtml = renderPage("vi", { health: hotHealth, activeTab: "device" });
    expect(deviceViHtml).toContain("WebGL2 Sẵn sàng");
    expect(deviceViHtml).toContain("Chuột chính xác");
    expect(deviceViHtml).toContain("Tối");
    expect(deviceViHtml).toContain("Đang sạc");

    const hardwareViHtml = renderPage("vi", { health: hotHealth, activeTab: "hardware" });
    expect(hardwareViHtml).toContain("Đang sạc");
    // Thermal at 112.4C >= 85C Rust threshold -> destructive
    expect(hardwareViHtml).toContain('data-variant="destructive"');

    const servicesViHtml = renderPage("vi", { health: hotHealth, activeTab: "device" });
    expect(servicesViHtml).toContain("250.000 nến lịch sử");
    // Optional JuliaManager not installed uses secondary instead of destructive
    const juliaBadge = servicesViHtml.match(/JuliaManager.*?data-slot="badge"[^>]*data-variant="([^"]+)"/)?.[1];
    expect(juliaBadge).toBe("secondary");

    const servicesEnHtml = renderPage("en", { health: hotHealth, activeTab: "device" });
    expect(servicesEnHtml).toContain("250,000 historical candles");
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

  it("composes and invokes onClick on real <Button render={<NavAnchor ... />} onClick={onClose} /> inside RouterProvider", async () => {
    let closeCount = 0;
    const onClose = () => {
      closeCount += 1;
    };
    const capturedAnchors: Array<Record<string, any>> = [];
    const origJsx = jsxRuntime.jsx;
    const jsxSpy = spyOn(jsxRuntime, "jsx").mockImplementation(
      (type: any, props: any, ...rest: any[]) => {
        if (type === "a" && props?.href === "/system") {
          capturedAnchors.push(props);
        }
        return origJsx(type, props, ...rest);
      },
    );

    const root = createRootRoute({
      component: () => (
        <I18nProvider locale="en">
          <Button
            render={<NavAnchor to="/system" />}
            variant="ghost"
            size="sm"
            onClick={onClose}
          >
            System Health
          </Button>
          <SettingsHeader
            settings={DEFAULT_LAB_SETTINGS}
            onChange={() => {}}
            activeDeck="desk"
            searchQuery=""
            onSearchQueryChange={() => {}}
            onJumpToResult={() => {}}
            onClose={onClose}
            isMobile={false}
          />
        </I18nProvider>
      ),
    });
    const indexRoute = createRoute({
      getParentRoute: () => root,
      path: "/",
      component: () => null,
    });
    const systemRoute = createRoute({
      getParentRoute: () => root,
      path: "/system",
      component: () => null,
    });
    const router = createRouter({
      routeTree: root.addChildren([indexRoute, systemRoute]),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    await router.load();

    let html = "";
    try {
      html = renderToString(<RouterProvider router={router} />).replace(/<!--.*?-->/g, "");
    } finally {
      jsxSpy.mockRestore();
    }

    expect(html).toContain('href="/system"');
    expect(html).toContain('data-slot="button"');
    expect(capturedAnchors.length).toBe(2);

    const buttonAnchor = capturedAnchors[0]!;
    expect(buttonAnchor.href).toBe("/system");
    expect(buttonAnchor.role).toBe("button");
    expect(buttonAnchor["data-slot"]).toBe("button");
    expect(buttonAnchor.type).toBeUndefined();
    expect(typeof buttonAnchor.onClick).toBe("function");

    buttonAnchor.onClick({
      button: 0,
      metaKey: false,
      altKey: false,
      ctrlKey: false,
      shiftKey: false,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    });
    expect(closeCount).toBe(1);

    // Also verify SettingsHeader's own Button+NavAnchor triggers onClose when clicked
    const settingsHeaderAnchor = capturedAnchors[1]!;
    settingsHeaderAnchor.onClick({
      button: 0,
      metaKey: false,
      altKey: false,
      ctrlKey: false,
      shiftKey: false,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    });
    expect(closeCount).toBe(2);
  });
});
