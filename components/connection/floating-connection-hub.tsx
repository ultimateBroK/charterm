"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  RadioIcon,
  CpuIcon,
  BotIcon,
  SendIcon,
  RefreshCwIcon,
  CheckCircle2Icon,
  AlertCircleIcon,
  EyeIcon,
  EyeOffIcon,
  PlusIcon,
  Trash2Icon,
  ZapIcon,
  GlobeIcon,
  KeyIcon,
  ExternalLinkIcon,
  ImageIcon,
  ShieldCheckIcon,
  X,
  LayersIcon,
  TrendingUpIcon,
  CheckSquareIcon,
  SquareIcon,
  SlidersHorizontalIcon,
  DownloadIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  SparklesIcon,
  BellRingIcon,
  SlidersIcon,
  ActivityIcon,
  FlaskConicalIcon,
  SendHorizonalIcon,
  Settings2Icon,
  BarChart3Icon,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useI18n, fill } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type {
  Mt5AccountSummary,
  Mt5Position,
  TelegramNotificationConfig,
} from "@/lib/mt5/types";
import { DEFAULT_TELEGRAM_CONFIG } from "@/lib/mt5/types";
import type { Mt5McpConfig } from "@/lib/mt5/mcp-client";
import { DEFAULT_MT5_MCP_CONFIG } from "@/lib/mt5/mcp-client";
import { AVAILABLE_AUTO_SIGNAL_PAIRS } from "@/lib/signals/config";

const MCP_STORAGE_KEY = "chat-lab:mt5-mcp-config";
const TG_STORAGE_KEY = "chat-lab:telegram-config";
const REFRESH_STORAGE_KEY = "chat-lab:mt5-auto-refresh";

export function FloatingConnectionHub() {
  const { locale, t, setLocale } = useI18n();
  const m = t.mt5Monitor;
  const isVi = locale === "vi";

  // Drawer state & Navigation
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "mt5" | "telegram" | "signals" | "dispatch" | "display"
  >("mt5");
  const [showPositions, setShowPositions] = useState(false);

  // MT5 MCP State
  const [mcpConfig, setMcpConfig] = useState<Mt5McpConfig>(DEFAULT_MT5_MCP_CONFIG);
  const [account, setAccount] = useState<Mt5AccountSummary | null>(null);
  const [positions, setPositions] = useState<Mt5Position[]>([]);
  const [source, setSource] = useState<
    "mt5-mcp" | "demo" | "cached" | "disconnected"
  >("disconnected");
  const [activeEndpoint, setActiveEndpoint] = useState<string>("");
  const [detectedEndpoints, setDetectedEndpoints] = useState<any[]>([]);
  const [autoRefreshSec, setAutoRefreshSec] = useState<number>(0.5);
  const [showMcpKey, setShowMcpKey] = useState(false);

  // Telegram State
  const [tgConfig, setTgConfig] = useState<TelegramNotificationConfig>({
    ...DEFAULT_TELEGRAM_CONFIG,
    language: (locale as "vi" | "en") || "vi",
  });
  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
  const [showTgToken, setShowTgToken] = useState(false);

  // Auto-signals state
  const [autoSignalResults, setAutoSignalResults] = useState<any[] | null>(null);

  // Status & Loading states
  const [isSyncing, setIsSyncing] = useState(false);
  const [isTestingMcp, setIsTestingMcp] = useState(false);
  const [testLoading, setTestLoading] = useState(false);
  const [chartLoading, setChartLoading] = useState(false);
  const [demoPosLoading, setDemoPosLoading] = useState(false);
  const [realDispatchLoading, setRealDispatchLoading] = useState(false);
  const [autoSignalLoading, setAutoSignalLoading] = useState(false);

  const [statusNotice, setStatusNotice] = useState<{
    type: "success" | "error" | "info";
    title: string;
    details?: string;
  } | null>(null);

  // Synchronize Telegram Notification Language with global app locale settings
  useEffect(() => {
    const sysLang = (locale as "vi" | "en") || "vi";
    setTgConfig((prev) => {
      if (prev.language === sysLang) return prev;
      const updated = { ...prev, language: sysLang };
      try {
        localStorage.setItem(TG_STORAGE_KEY, JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  }, [locale]);

  // Load configs from localStorage on mount
  useEffect(() => {
    try {
      const savedMcp = localStorage.getItem(MCP_STORAGE_KEY);
      if (savedMcp) {
        setMcpConfig({ ...DEFAULT_MT5_MCP_CONFIG, ...JSON.parse(savedMcp) });
      }

      const savedRefresh = localStorage.getItem(REFRESH_STORAGE_KEY);
      if (savedRefresh !== null) {
        const parsed = parseFloat(savedRefresh);
        if (!isNaN(parsed) && parsed >= 0) {
          setAutoRefreshSec(parsed);
        }
      }

      const savedTg = localStorage.getItem(TG_STORAGE_KEY);
      if (savedTg) {
        const parsed = JSON.parse(savedTg);
        const parsedChatIds =
          Array.isArray(parsed.chatIds) && parsed.chatIds.length > 0
            ? parsed.chatIds
            : parsed.chatId
              ? [parsed.chatId]
              : [""];
        const validIds = parsedChatIds
          .map((c: string) => c.trim())
          .filter((c: string) => c.length > 0);
        const activeIds = Array.isArray(parsed.activeChatIds)
          ? parsed.activeChatIds
          : validIds;

        const newConfig: TelegramNotificationConfig = {
          ...DEFAULT_TELEGRAM_CONFIG,
          language: (locale as "vi" | "en") || "vi",
          ...parsed,
          chatIds: parsedChatIds,
          activeChatIds: activeIds,
          chatId: parsedChatIds[0] || "",
        };
        setTgConfig(newConfig);
        setSelectedChannels(activeIds);
      }
    } catch (e) {}
  }, [locale]);

  // Save MCP config
  const updateMcpConfig = (key: keyof Mt5McpConfig, value: any) => {
    const updated = { ...mcpConfig, [key]: value };
    setMcpConfig(updated);
    try {
      localStorage.setItem(MCP_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {}
  };

  // Save Telegram config
  const updateTgConfig = (key: keyof TelegramNotificationConfig, value: any) => {
    const updated = { ...tgConfig, [key]: value };
    setTgConfig(updated);
    try {
      localStorage.setItem(TG_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {}
  };

  // Handle language switch from inside the Hub (synchronizes both app locale and Telegram config)
  const handleLanguageChange = (lang: "vi" | "en") => {
    setLocale(lang);
    updateTgConfig("language", lang);
  };

  // Save Refresh rate
  const updateRefreshSec = (sec: number) => {
    setAutoRefreshSec(sec);
    try {
      localStorage.setItem(REFRESH_STORAGE_KEY, String(sec));
    } catch (e) {}
  };

  // Fetch Live MT5 Status
  const fetchMt5Status = useCallback(
    async (silent = false) => {
      if (!silent) setIsSyncing(true);
      try {
        let endpoint = mcpConfig.endpoint || "http://127.0.0.1:22346/mcp";
        let apiKey = mcpConfig.apiKey || "";

        try {
          const savedMcp = localStorage.getItem(MCP_STORAGE_KEY);
          if (savedMcp) {
            const parsed = JSON.parse(savedMcp);
            if (parsed.endpoint) endpoint = parsed.endpoint;
            if (parsed.apiKey) apiKey = parsed.apiKey;
          }
        } catch (e) {}

        let tgStr = "";
        try {
          const savedTg = localStorage.getItem(TG_STORAGE_KEY);
          if (savedTg) tgStr = savedTg;
        } catch (e) {}

        const url = new URL("/api/mt5/account", window.location.href);
        url.searchParams.set("mcpEndpoint", endpoint);
        url.searchParams.set("autoRefreshSec", String(autoRefreshSec));

        const headers: Record<string, string> = {};
        if (apiKey) headers["x-mcp-api-key"] = apiKey;
        if (tgStr) headers["x-telegram-config"] = tgStr;

        const res = await fetch(url.toString(), { headers });
        const data = await res.json();

        if (data.detectedEndpoints && Array.isArray(data.detectedEndpoints)) {
          setDetectedEndpoints(data.detectedEndpoints);
        }
        if (data.activeEndpoint) {
          setActiveEndpoint(data.activeEndpoint);
        }

        if (data.success && data.account) {
          setAccount(data.account);
          setPositions(data.positions || []);
          setSource(data.connected === false ? "disconnected" : (data.source || "cached"));
        } else if (data.connected === false) {
          setSource("disconnected");
        }
      } catch (err) {
        setSource("disconnected");
      } finally {
        if (!silent) setIsSyncing(false);
      }
    },
    [mcpConfig.endpoint, mcpConfig.apiKey, autoRefreshSec]
  );

  // Auto-sync when drawer is open
  useEffect(() => {
    fetchMt5Status(true);
    if (!isOpen) return;

    const timer = setInterval(() => {
      fetchMt5Status(true);
    }, 2500);

    return () => clearInterval(timer);
  }, [isOpen, fetchMt5Status]);

  // Test MT5 MCP Connection
  const handleTestMcp = async () => {
    setIsTestingMcp(true);
    setStatusNotice(null);
    try {
      const url = new URL("/api/mt5/account", window.location.href);
      url.searchParams.set("mcpEndpoint", mcpConfig.endpoint);

      const headers: Record<string, string> = {};
      if (mcpConfig.apiKey) {
        headers["x-mcp-api-key"] = mcpConfig.apiKey;
      }

      const res = await fetch(url.toString(), { headers });
      const data = await res.json();

      if (data.detectedEndpoints && Array.isArray(data.detectedEndpoints)) {
        setDetectedEndpoints(data.detectedEndpoints);
      }

      if (data.activeEndpoint && data.activeEndpoint !== mcpConfig.endpoint) {
        updateMcpConfig("endpoint", data.activeEndpoint);
      }

      if (data.success && data.source === "mt5-mcp" && data.account) {
        setAccount(data.account);
        setSource("mt5-mcp");
        setStatusNotice({
          type: "success",
          title: fill(m.mcpSuccessMsg, { server: data.account.server }),
          details: fill(m.mcpSuccessDetails, {
            login: data.account.login,
            broker: data.account.broker,
            balance: data.account.balance.toLocaleString(),
          }),
        });
      } else if (data.success && data.account) {
        setAccount(data.account);
        setSource(data.source || "demo");
        setStatusNotice({
          type: "info",
          title: isVi
            ? "Đang dùng chế độ Demo Mock Data (MCP Bridge Offline)."
            : "Running in Demo Mock Data mode (MCP Bridge Offline).",
          details: isVi
            ? "Hãy mở ứng dụng MT5 và khởi chạy MCP Bridge để kết nối trực tiếp."
            : "Please open MT5 and launch MCP Bridge for live connection.",
        });
      } else {
        setStatusNotice({
          type: "error",
          title: data.error || m.mcpErrorMsg,
          details: m.mcpErrorDetails,
        });
      }
    } catch (err: any) {
      setStatusNotice({
        type: "error",
        title: err?.message || m.mcpConnectionError,
      });
    } finally {
      setIsTestingMcp(false);
    }
  };

  // Channel helper
  const currentChatIds =
    Array.isArray(tgConfig.chatIds) && tgConfig.chatIds.length > 0
      ? tgConfig.chatIds
      : [tgConfig.chatId || ""];

  const validChatIds = currentChatIds
    .map((c) => (c ? c.trim() : ""))
    .filter((c) => c.length > 0);
  const isTgConfigured = Boolean(tgConfig.botToken && validChatIds.length > 0);

  const handleUpdateChatId = (index: number, val: string) => {
    const oldVal = currentChatIds[index]?.trim();
    const updated = [...currentChatIds];
    updated[index] = val;
    const newPrimary = updated.find((c) => c.trim().length > 0) || updated[0] || "";

    let updatedActive = [...selectedChannels];
    if (oldVal && updatedActive.includes(oldVal)) {
      updatedActive = updatedActive
        .map((c) => (c === oldVal ? val.trim() : c))
        .filter((c) => c.length > 0);
    } else if (val.trim() && !updatedActive.includes(val.trim())) {
      updatedActive.push(val.trim());
    }

    setSelectedChannels(updatedActive);

    const newConfig = {
      ...tgConfig,
      chatIds: updated,
      activeChatIds: updatedActive,
      chatId: newPrimary,
    };
    setTgConfig(newConfig);
    try {
      localStorage.setItem(TG_STORAGE_KEY, JSON.stringify(newConfig));
    } catch (e) {}
  };

  const handleAddChatId = () => {
    const updated = [...currentChatIds, ""];
    const newConfig = { ...tgConfig, chatIds: updated };
    setTgConfig(newConfig);
    try {
      localStorage.setItem(TG_STORAGE_KEY, JSON.stringify(newConfig));
    } catch (e) {}
  };

  const handleRemoveChatId = (index: number) => {
    if (currentChatIds.length <= 1) {
      handleUpdateChatId(0, "");
      return;
    }
    const removedVal = currentChatIds[index]?.trim();
    const updated = currentChatIds.filter((_, i) => i !== index);
    const newPrimary = updated.find((c) => c.trim().length > 0) || updated[0] || "";
    const updatedActive = selectedChannels.filter((c) => c !== removedVal);
    setSelectedChannels(updatedActive);

    const newConfig = {
      ...tgConfig,
      chatIds: updated,
      activeChatIds: updatedActive,
      chatId: newPrimary,
    };
    setTgConfig(newConfig);
    try {
      localStorage.setItem(TG_STORAGE_KEY, JSON.stringify(newConfig));
    } catch (e) {}
  };

  const handleToggleChannelActive = (chatId: string) => {
    const cleanId = chatId.trim();
    if (!cleanId) return;
    let next: string[];
    if (selectedChannels.includes(cleanId)) {
      next = selectedChannels.filter((c) => c !== cleanId);
    } else {
      next = [...selectedChannels, cleanId];
    }
    setSelectedChannels(next);
    const newConfig = { ...tgConfig, activeChatIds: next };
    setTgConfig(newConfig);
    try {
      localStorage.setItem(TG_STORAGE_KEY, JSON.stringify(newConfig));
    } catch (e) {}
  };

  const toggleSelectAllChannels = () => {
    if (selectedChannels.length === validChatIds.length) {
      setSelectedChannels([]);
      const newConfig = { ...tgConfig, activeChatIds: [] };
      setTgConfig(newConfig);
      try {
        localStorage.setItem(TG_STORAGE_KEY, JSON.stringify(newConfig));
      } catch (e) {}
    } else {
      setSelectedChannels(validChatIds);
      const newConfig = { ...tgConfig, activeChatIds: validChatIds };
      setTgConfig(newConfig);
      try {
        localStorage.setItem(TG_STORAGE_KEY, JSON.stringify(newConfig));
      } catch (e) {}
    }
  };

  // Toggle Signal Pair
  const toggleSignalPair = (sym: string) => {
    const current = tgConfig.autoSignalPairs || [
      "XAUUSD",
      "EURUSD",
      "GBPUSD",
      "USDJPY",
    ];
    let next: string[];
    if (current.includes(sym)) {
      next = current.filter((s) => s !== sym);
    } else {
      next = [...current, sym];
    }
    updateTgConfig("autoSignalPairs", next);
  };

  // Basic Ping Test
  const handleTestTelegram = async () => {
    if (!tgConfig.botToken || validChatIds.length === 0) {
      setStatusNotice({
        type: "error",
        title: isVi
          ? "Vui lòng nhập Bot Token và ít nhất 1 Chat ID hợp lệ."
          : "Please enter Bot Token and at least 1 valid Chat ID.",
      });
      return;
    }

    setTestLoading(true);
    setStatusNotice(null);
    try {
      const activeTargets =
        selectedChannels.length > 0 ? selectedChannels : validChatIds;
      const res = await fetch("/api/telegram/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: tgConfig,
          targetChatIds: activeTargets,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setStatusNotice({
          type: "success",
          title: data.message || m.tgTestSuccess,
        });
      } else {
        setStatusNotice({
          type: "error",
          title: data.error || m.tgTestFail,
        });
      }
    } catch (err: any) {
      setStatusNotice({
        type: "error",
        title: err?.message || m.tgTestFail,
      });
    } finally {
      setTestLoading(false);
    }
  };

  // Test Demo Chart
  const handleTestChart = async () => {
    if (!tgConfig.botToken || validChatIds.length === 0) {
      setStatusNotice({
        type: "error",
        title: isVi
          ? "Vui lòng nhập Bot Token và ít nhất 1 Chat ID."
          : "Please enter Bot Token and Chat ID.",
      });
      return;
    }
    setChartLoading(true);
    setStatusNotice(null);
    try {
      const activeTargets =
        selectedChannels.length > 0 ? selectedChannels : validChatIds;
      const res = await fetch("/api/telegram/test-chart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: tgConfig, targetChatIds: activeTargets }),
      });
      const data = await res.json();
      if (data.success) {
        setStatusNotice({
          type: "success",
          title: data.message || m.tgChartSuccess,
        });
      } else {
        setStatusNotice({
          type: "error",
          title: data.error || m.tgChartFail,
        });
      }
    } catch (err: any) {
      setStatusNotice({
        type: "error",
        title: err?.message || m.tgChartFail,
      });
    } finally {
      setChartLoading(false);
    }
  };

  // Real Data Dispatches
  const handleRunRealDispatch = async (
    mode: "real_charts" | "direct" | "positions" | "snapshot" | "growth"
  ) => {
    if (!tgConfig.botToken || validChatIds.length === 0) {
      setStatusNotice({
        type: "error",
        title: isVi
          ? "Vui lòng cấu hình Bot Token và Chat ID trước."
          : "Please configure Bot Token and Chat ID first.",
      });
      return;
    }

    setRealDispatchLoading(true);
    setStatusNotice(null);

    let endpoint = "/api/telegram/send-direct-positions";
    let fallbackSuccess = m.tgDirectTradeSuccess;
    let fallbackFail = m.tgDirectTradeFail;

    if (mode === "real_charts") {
      endpoint = "/api/telegram/send-position-charts";
      fallbackSuccess = m.tgChartSuccess;
      fallbackFail = m.tgChartFail;
    } else if (mode === "positions") {
      endpoint = "/api/telegram/send-positions";
      fallbackSuccess = m.tgPositionsSuccess;
      fallbackFail = m.tgPositionsFail;
    } else if (mode === "snapshot") {
      endpoint = "/api/telegram/send-account-snapshot";
      fallbackSuccess = m.tgSnapshotSuccess;
      fallbackFail = m.tgSnapshotFail;
    } else if (mode === "growth") {
      endpoint = "/api/telegram/send-account-growth";
      fallbackSuccess = m.tgGrowthSuccess;
      fallbackFail = m.tgGrowthFail;
    }

    try {
      const activeTargets =
        selectedChannels.length > 0 ? selectedChannels : validChatIds;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: tgConfig,
          targetChatIds: activeTargets,
          demo: false,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setStatusNotice({
          type: "success",
          title: data.message || fallbackSuccess,
        });
      } else {
        setStatusNotice({
          type: "error",
          title: data.error || fallbackFail,
        });
      }
    } catch (err: any) {
      setStatusNotice({
        type: "error",
        title: err?.message || fallbackFail,
      });
    } finally {
      setRealDispatchLoading(false);
    }
  };

  // Run Auto Signal Scanner
  const handleRunAutoSignalScan = async () => {
    if (!tgConfig.botToken || validChatIds.length === 0) {
      setStatusNotice({
        type: "error",
        title: isVi
          ? "Vui lòng cấu hình Bot Token và Chat ID trước."
          : "Please configure Bot Token and Chat ID first.",
      });
      return;
    }

    setAutoSignalLoading(true);
    setStatusNotice(null);
    setAutoSignalResults(null);

    try {
      const activeTargets =
        selectedChannels.length > 0 ? selectedChannels : validChatIds;
      const res = await fetch("/api/telegram/dispatch-signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: tgConfig,
          targetChatIds: activeTargets,
          mode: "scan_all",
        }),
      });
      const data = await res.json();
      if (data.results) {
        setAutoSignalResults(data.results);
      }
      if (data.success) {
        setStatusNotice({
          type: "success",
          title: data.message || (isVi ? "Đã quét và phát tín hiệu tự động thành công!" : "Auto signals scanned and dispatched successfully!"),
        });
      } else {
        setStatusNotice({
          type: "info",
          title: isVi
            ? "Đã hoàn thành lượt quét tín hiệu"
            : "Signal scan round completed",
          details:
            data.message ||
            data.error ||
            (isVi
              ? "Không có cặp nào vượt qua ngưỡng điểm tin cậy yêu cầu."
              : "No pairs exceeded required confluence score threshold."),
        });
      }
    } catch (err: any) {
      setStatusNotice({
        type: "error",
        title: isVi ? "Lỗi bắn tín hiệu tự động" : "Auto signal dispatch error",
        details: err?.message,
      });
    } finally {
      setAutoSignalLoading(false);
    }
  };

  const isMt5Live = source === "mt5-mcp";
  const isMt5Demo = source === "demo";

  // Draggable Button Position State
  const [btnPos, setBtnPos] = useState<{ x: number; y: number } | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ startX: number; startY: number; initX: number; initY: number }>({
    startX: 0,
    startY: 0,
    initX: 0,
    initY: 0,
  });

  // Tab Navigation Refs for auto-scrolling active option into view
  const tabNavRef = useRef<HTMLDivElement>(null);
  const tabBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tabBodyRef = useRef<HTMLDivElement>(null);

  // Auto-scroll active tab into view whenever it changes or drawer opens
  useEffect(() => {
    if (!isOpen) return;
    const btn = tabBtnRefs.current[activeTab];
    if (btn) {
      btn.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [activeTab, isOpen]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("chat-lab:floating-btn-pos");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.x === "number" && typeof parsed.y === "number") {
          const clampedX = Math.max(12, Math.min(window.innerWidth - 60, parsed.x));
          const clampedY = Math.max(12, Math.min(window.innerHeight - 60, parsed.y));
          setBtnPos({ x: clampedX, y: clampedY });
        }
      }
    } catch (e) {}
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    isDraggingRef.current = false;
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initX: rect.left,
      initY: rect.top,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragStartRef.current.startX === 0 && dragStartRef.current.startY === 0) return;
    const dx = e.clientX - dragStartRef.current.startX;
    const dy = e.clientY - dragStartRef.current.startY;
    if (!isDraggingRef.current && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
      isDraggingRef.current = true;
    }
    if (isDraggingRef.current) {
      const nextX = Math.max(12, Math.min(window.innerWidth - 60, dragStartRef.current.initX + dx));
      const nextY = Math.max(12, Math.min(window.innerHeight - 60, dragStartRef.current.initY + dy));
      setBtnPos({ x: nextX, y: nextY });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isDraggingRef.current) {
      if (btnPos) {
        try {
          localStorage.setItem("chat-lab:floating-btn-pos", JSON.stringify(btnPos));
        } catch (err) {}
      }
    } else {
      setIsOpen((prev) => !prev);
      setStatusNotice(null);
    }
    dragStartRef.current = { startX: 0, startY: 0, initX: 0, initY: 0 };
    isDraggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch (err) {}
  };

  // Determine drawer placement style based on button position
  const getDrawerPlacement = () => {
    if (!btnPos || typeof window === "undefined") {
      return {};
    }
    const isBottomHalf = btnPos.y > window.innerHeight / 2;
    const isRightHalf = btnPos.x > window.innerWidth / 2;

    const style: React.CSSProperties = {};
    if (isBottomHalf) {
      style.bottom = `${Math.max(12, window.innerHeight - btnPos.y + 12)}px`;
      style.top = "auto";
    } else {
      style.top = `${Math.max(12, btnPos.y + 56)}px`;
      style.bottom = "auto";
    }

    if (isRightHalf) {
      style.right = `${Math.max(12, window.innerWidth - (btnPos.x + 48))}px`;
      style.left = "auto";
    } else {
      style.left = `${Math.max(12, btnPos.x)}px`;
      style.right = "auto";
    }
    return style;
  };

  return (
    <>
      {/* Liquid Glass Draggable Floating Trigger Button */}
      <div
        className={cn(
          "fixed z-50 transition-shadow",
          !btnPos && "right-4 bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] md:right-6 md:bottom-6"
        )}
        style={btnPos ? { left: `${btnPos.x}px`, top: `${btnPos.y}px` } : undefined}
      >
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className={cn(
            "glass-elevated relative group h-12 w-12 rounded-full border transition-transform duration-200 flex items-center justify-center transform-gpu cursor-grab active:cursor-grabbing touch-none select-none",
            isOpen
              ? "rotate-90 bg-zinc-900 text-white dark:bg-zinc-900/90 dark:border-zinc-700 dark:text-foreground glass-accent-ring shadow-xl"
              : isMt5Live
                ? "bg-emerald-500 text-white border-emerald-600 dark:bg-emerald-500/20 dark:border-emerald-500/40 dark:text-emerald-400 glass-accent-ring hover:scale-105 hover:bg-emerald-600 dark:hover:bg-emerald-500/30 shadow-lg shadow-emerald-500/20"
                : isMt5Demo
                  ? "bg-amber-500 text-white border-amber-600 dark:bg-amber-500/20 dark:border-amber-500/40 dark:text-amber-400 glass-accent-ring hover:scale-105 hover:bg-amber-600 dark:hover:bg-amber-500/30 shadow-lg shadow-amber-500/20"
                  : "bg-background/95 border-border/80 text-foreground hover:text-foreground hover:scale-105 hover:border-primary/50 shadow-lg dark:bg-zinc-800/60 dark:border-border/40 dark:text-muted-foreground dark:hover:text-foreground"
          )}
          title={isVi ? "Kéo để di chuyển vị trí | Bấm để Mở kết nối MT5 & Telegram" : "Drag to move | Click to Open MT5 & Telegram Hub"}
        >
          {!isOpen && (
            <>
              {/* MT5 Status Pulse Dot */}
              <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 pointer-events-none">
                {isMt5Live && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                )}
                <span
                  className={cn(
                    "relative inline-flex rounded-full h-3.5 w-3.5 border-2 border-background shadow-xs",
                    isMt5Live
                      ? "bg-emerald-500"
                      : isMt5Demo
                        ? "bg-amber-400"
                        : "bg-zinc-600"
                  )}
                />
              </span>

              {/* Telegram Status Badge */}
              {isTgConfigured && (
                <span className="absolute -bottom-1 -left-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-sky-500 border-2 border-background text-[7px] text-white font-bold shadow-xs pointer-events-none">
                  TG
                </span>
              )}
            </>
          )}

          {isOpen ? (
            <X className="h-5 w-5 pointer-events-none" />
          ) : (
            <SlidersHorizontalIcon className="h-5 w-5 transition-transform group-hover:rotate-45 pointer-events-none" />
          )}
        </button>
      </div>

      {/* Spacious Liquid Glass Floating Drawer Panel */}
      <div
        style={getDrawerPlacement()}
        className={cn(
          "glass-elevated fixed z-50 flex h-[680px] max-h-[calc(100dvh-5.5rem)] flex-col rounded-3xl border border-border/80 dark:border-border/40 p-0 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.18)] dark:shadow-2xl transform-gpu transition-all duration-300 ease-out md:w-[540px] overflow-hidden",
          !btnPos && "right-3 left-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:left-auto md:right-6 md:bottom-20 origin-bottom-right",
          isOpen
            ? "translate-y-0 scale-100 opacity-100 pointer-events-auto"
            : "translate-y-4 scale-95 opacity-0 pointer-events-none"
        )}
      >
        {/* Ambient Top Glow Layer */}
        <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-purple-500/10 via-sky-500/5 to-transparent pointer-events-none" />

        {/* Liquid Glass Header */}
        <div className="relative z-10 flex items-center justify-between border-b glass-hairline px-4 py-3 shrink-0 bg-card/60 dark:bg-transparent">
          <div className="flex items-center gap-2.5">
            <div className="glass-chip flex h-8.5 w-8.5 items-center justify-center rounded-xl text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/15 border-purple-200 dark:border-purple-500/20 shadow-xs">
              <SlidersHorizontalIcon className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-foreground tracking-tight">
                  {isVi ? "Trạm Quản Lý Kết Nối" : "Connections Hub"}
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/20 font-bold uppercase shadow-xs">
                  {m.readOnlyBadge}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {isVi ? "Cấu hình chi tiết MT5 MCP Bridge & Telegram Bot" : "Full MT5 MCP & Telegram Bridge Configuration"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Quick Sync Button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => fetchMt5Status(false)}
              disabled={isSyncing}
              className="glass-chip h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer border-border/70 dark:border-border/40"
              title={m.refreshNow}
            >
              <RefreshCwIcon
                className={cn("h-3.5 w-3.5", isSyncing && "animate-spin text-purple-600 dark:text-purple-400")}
              />
            </Button>

            {/* Close Button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsOpen(false)}
              className="glass-chip h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer border-border/70 dark:border-border/40"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Global Status Health Bar */}
        <div className="relative z-10 grid grid-cols-2 gap-2 px-4 py-2 border-b glass-hairline glass-nav text-xs shrink-0">
          <div className="glass-chip flex items-center gap-2 px-2.5 py-1 rounded-xl bg-background/60 dark:bg-transparent border-border/70 dark:border-border/40">
            <span
              className={cn(
                "h-2 w-2 rounded-full shrink-0 shadow-xs",
                isMt5Live
                  ? "bg-emerald-500 animate-pulse"
                  : isMt5Demo
                    ? "bg-amber-500"
                    : "bg-rose-500"
              )}
            />
            <span className="truncate font-semibold text-[11px] text-foreground">
              {isMt5Live
                ? "MT5: " + m.mcpDirectBadge
                : isMt5Demo
                  ? "MT5: " + m.demo
                  : "MT5: " + m.disconnectedBadge}
            </span>
          </div>

          <div className="glass-chip flex items-center gap-2 px-2.5 py-1 rounded-xl bg-background/60 dark:bg-transparent border-border/70 dark:border-border/40">
            <span
              className={cn(
                "h-2 w-2 rounded-full shrink-0 shadow-xs",
                isTgConfigured ? "bg-sky-500" : "bg-zinc-400 dark:bg-zinc-600"
              )}
            />
            <span className="truncate font-semibold text-[11px] text-foreground">
              {isTgConfigured
                ? `TG: ${selectedChannels.length || validChatIds.length}/${validChatIds.length} ${isVi ? "Kênh" : "Channels"}`
                : "TG: " + m.disconnectedBadge}
            </span>
          </div>
        </div>

        {/* 5 Full Navigation Tabs */}
        <div
          ref={tabNavRef}
          className="relative z-10 flex border-b glass-hairline px-3 pt-2 gap-1 shrink-0 overflow-x-auto scroll-smooth bg-muted/40 dark:bg-background/20 scrollbar-none"
        >
          <button
            type="button"
            ref={(el) => {
              tabBtnRefs.current["mt5"] = el;
            }}
            onClick={() => setActiveTab("mt5")}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-t-xl border-b-2 transition-all cursor-pointer whitespace-nowrap",
              activeTab === "mt5"
                ? "border-purple-600 text-purple-700 bg-purple-50 dark:border-purple-500 dark:text-purple-300 dark:bg-purple-500/10 shadow-xs font-bold"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30"
            )}
          >
            <CpuIcon className="h-3.5 w-3.5" />
            <span>{m.tabMcp}</span>
          </button>

          <button
            type="button"
            ref={(el) => {
              tabBtnRefs.current["telegram"] = el;
            }}
            onClick={() => setActiveTab("telegram")}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-t-xl border-b-2 transition-all cursor-pointer whitespace-nowrap",
              activeTab === "telegram"
                ? "border-sky-600 text-sky-700 bg-sky-50 dark:border-sky-500 dark:text-sky-300 dark:bg-sky-500/10 shadow-xs font-bold"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30"
            )}
          >
            <BotIcon className="h-3.5 w-3.5" />
            <span>{m.tabTelegram}</span>
          </button>

          <button
            type="button"
            ref={(el) => {
              tabBtnRefs.current["dispatch"] = el;
            }}
            onClick={() => setActiveTab("dispatch")}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-t-xl border-b-2 transition-all cursor-pointer whitespace-nowrap",
              activeTab === "dispatch"
                ? "border-blue-600 text-blue-700 bg-blue-50 dark:border-blue-500 dark:text-blue-300 dark:bg-blue-500/10 shadow-xs font-bold"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30"
            )}
          >
            <SendHorizonalIcon className="h-3.5 w-3.5" />
            <span>{isVi ? "Đẩy Dữ Liệu" : "Push Data"}</span>
          </button>

          <button
            type="button"
            ref={(el) => {
              tabBtnRefs.current["signals"] = el;
            }}
            onClick={() => setActiveTab("signals")}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-t-xl border-b-2 transition-all cursor-pointer whitespace-nowrap",
              activeTab === "signals"
                ? "border-emerald-600 text-emerald-700 bg-emerald-50 dark:border-emerald-500 dark:text-emerald-300 dark:bg-emerald-500/10 shadow-xs font-bold"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30"
            )}
          >
            <SparklesIcon className="h-3.5 w-3.5" />
            <span>Auto Signals</span>
          </button>

          <button
            type="button"
            ref={(el) => {
              tabBtnRefs.current["display"] = el;
            }}
            onClick={() => setActiveTab("display")}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-t-xl border-b-2 transition-all cursor-pointer whitespace-nowrap",
              activeTab === "display"
                ? "border-amber-600 text-amber-700 bg-amber-50 dark:border-amber-500 dark:text-amber-300 dark:bg-amber-500/10 shadow-xs font-bold"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30"
            )}
          >
            <Settings2Icon className="h-3.5 w-3.5" />
            <span>{isVi ? "Tùy Chọn Hiển Thị" : "Display Options"}</span>
          </button>
        </div>

        {/* Instant Status Notice Toast */}
        {statusNotice && (
          <div
            className={cn(
              "relative z-10 mx-4 mt-3 p-2.5 rounded-2xl border text-xs flex items-start gap-2 animate-in fade-in slide-in-from-top-1 shrink-0 shadow-xs",
              statusNotice.type === "success"
                ? "border-emerald-500/30 text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10"
                : statusNotice.type === "error"
                  ? "border-rose-500/30 text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10"
                  : "border-sky-500/30 text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10"
            )}
          >
            {statusNotice.type === "success" ? (
              <CheckCircle2Icon className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            ) : statusNotice.type === "error" ? (
              <AlertCircleIcon className="h-4 w-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            ) : (
              <RadioIcon className="h-4 w-4 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{statusNotice.title}</p>
              {statusNotice.details && (
                <p className="text-[11px] opacity-85 mt-0.5 break-words">
                  {statusNotice.details}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Scrollable Tab Body */}
        <div ref={tabBodyRef} className="relative z-10 flex-1 overflow-y-auto p-4 space-y-4 text-xs custom-scrollbar">
          {/* TAB 1: MT5 MCP SETTINGS */}
          {activeTab === "mt5" && (
            <div className="space-y-4">
              {/* Master MCP Toggle & Status Header */}
              <div className="glass-surface p-3.5 rounded-2xl flex items-center justify-between bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-400 flex items-center justify-center">
                    <ZapIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-semibold text-foreground block">
                      {m.mcpEnableToggle}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {mcpConfig.enabled
                        ? isVi
                          ? "Bridge đang hoạt động"
                          : "Bridge is enabled"
                        : isVi
                          ? "Tạm dừng kết nối MCP"
                          : "Bridge is disabled"}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => updateMcpConfig("enabled", !mcpConfig.enabled)}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none shadow-inner",
                    mcpConfig.enabled ? "bg-purple-600 dark:bg-purple-500" : "bg-muted-foreground/30 dark:bg-muted"
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out",
                      mcpConfig.enabled ? "translate-x-5" : "translate-x-0"
                    )}
                  />
                </button>
              </div>

              {/* Account Quick Preview (Liquid Glass Card) */}
              {account && (
                <div className="glass-surface p-3.5 rounded-2xl space-y-2.5 bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheckIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span className="font-mono font-medium text-foreground">
                        #{account.login} ({account.broker || "MetaQuotes"} · {account.server})
                      </span>
                    </div>
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full font-mono font-bold text-[10px] border shadow-xs",
                        account.floatingProfit >= 0
                          ? "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30"
                          : "text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30"
                      )}
                    >
                      {account.floatingProfit >= 0 ? "+" : ""}$
                      {account.floatingProfit.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 text-center pt-2 border-t glass-hairline">
                    <div className="glass-inset p-2 rounded-xl bg-background/70 dark:bg-transparent border border-border/60 dark:border-border/40">
                      <span className="text-[10px] text-muted-foreground block font-medium">
                        Balance
                      </span>
                      <span className="font-semibold font-mono text-foreground text-[11px]">
                        ${account.balance.toLocaleString()}
                      </span>
                    </div>
                    <div className="glass-inset p-2 rounded-xl bg-background/70 dark:bg-transparent border border-border/60 dark:border-border/40">
                      <span className="text-[10px] text-muted-foreground block font-medium">
                        Equity
                      </span>
                      <span className="font-semibold font-mono text-foreground text-[11px]">
                        ${account.equity.toLocaleString()}
                      </span>
                    </div>
                    <div className="glass-inset p-2 rounded-xl bg-background/70 dark:bg-transparent border border-border/60 dark:border-border/40">
                      <span className="text-[10px] text-muted-foreground block font-medium">
                        {m.freeMargin}
                      </span>
                      <span className="font-semibold font-mono text-foreground text-[11px]">
                        ${account.freeMargin ? account.freeMargin.toLocaleString() : "0"}
                      </span>
                    </div>
                    <div className="glass-inset p-2 rounded-xl bg-background/70 dark:bg-transparent border border-border/60 dark:border-border/40">
                      <span className="text-[10px] text-muted-foreground block font-medium">
                        {m.marginLevel}
                      </span>
                      <span className="font-semibold font-mono text-foreground text-[11px]">
                        {account.marginLevel ? `${account.marginLevel.toFixed(0)}%` : "N/A"}
                      </span>
                    </div>
                  </div>

                  {/* Open Positions Accordion */}
                  {positions.length > 0 && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setShowPositions(!showPositions)}
                        className="w-full flex items-center justify-between text-[11px] text-foreground font-semibold py-1.5 px-2.5 rounded-lg glass-chip bg-background/60 hover:bg-muted/50 dark:bg-transparent cursor-pointer border border-border/60 dark:border-border/40"
                      >
                        <span className="flex items-center gap-1.5 font-semibold">
                          <ActivityIcon className="size-3 text-purple-600 dark:text-purple-400" />
                          {isVi ? `Vị thế đang mở (${positions.length} lệnh)` : `${m.openPositionsTitle} (${positions.length})`}
                        </span>
                        {showPositions ? (
                          <ChevronUpIcon className="size-3" />
                        ) : (
                          <ChevronDownIcon className="size-3" />
                        )}
                      </button>

                      {showPositions && (
                        <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto pr-1">
                          {positions.map((p) => (
                            <div
                              key={p.ticket}
                              className="glass-inset p-2 rounded-xl flex items-center justify-between text-[11px] font-mono bg-background/70 dark:bg-transparent border border-border/60 dark:border-border/40"
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={cn(
                                    "px-1.5 py-0.2 text-[9px] font-bold rounded",
                                    p.type === "BUY"
                                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-400"
                                      : "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-400"
                                  )}
                                >
                                  {p.type}
                                </span>
                                <span className="font-bold text-foreground">
                                  {p.symbol}
                                </span>
                                <span className="text-muted-foreground">
                                  {p.volume} lots @ {p.openPrice}
                                </span>
                              </div>
                              <span
                                className={cn(
                                  "font-bold",
                                  p.profit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                                )}
                              >
                                {p.profit >= 0 ? "+" : ""}${p.profit.toFixed(2)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Auto-detected Ports Grid */}
              <div className="glass-surface p-3.5 rounded-2xl space-y-2.5 bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <RadioIcon className="size-3.5 text-purple-600 dark:text-purple-400 animate-pulse" />
                    {isVi ? "Cổng MT5 MCP Tự Nhận Diện:" : "Auto-Detected MCP Ports:"}
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono font-medium">
                    22345 - 22350
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {detectedEndpoints.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground italic">
                      {isVi
                        ? 'Bấm "Kiểm tra / Auto-Detect" bên dưới để quét các port MCP.'
                        : 'Click "Test / Auto-Detect" below to scan running MCP ports.'}
                    </p>
                  ) : (
                    detectedEndpoints.map((ep) => {
                      const isSelected = mcpConfig.endpoint === ep.endpoint;
                      return (
                        <button
                          key={ep.endpoint}
                          type="button"
                          onClick={() => {
                            if (ep.online) {
                              updateMcpConfig("endpoint", ep.endpoint);
                            }
                          }}
                          disabled={!ep.online}
                          className={cn(
                            "flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-mono border transition-all cursor-pointer",
                            ep.online
                              ? isSelected
                                ? "bg-purple-600 text-white border-purple-600 dark:bg-purple-500/30 dark:border-purple-500 dark:text-purple-200 font-bold shadow-xs glass-accent-ring"
                                : "bg-background hover:bg-emerald-50 text-emerald-700 border-border hover:border-emerald-400 dark:glass-chip dark:text-emerald-400 dark:hover:bg-emerald-500/20 font-medium"
                              : "bg-muted/30 text-muted-foreground/50 border-border/40 opacity-50 cursor-not-allowed"
                          )}
                        >
                          <span
                            className={cn(
                              "size-1.5 rounded-full shadow-xs",
                              ep.online ? (isSelected ? "bg-white" : "bg-emerald-500") : "bg-zinc-400 dark:bg-zinc-600"
                            )}
                          />
                          <span>Port {ep.port || ep.endpoint}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Endpoint URL Input */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-foreground/80 dark:text-muted-foreground flex items-center gap-1">
                  <GlobeIcon className="size-3 text-muted-foreground" />
                  {m.mcpEndpointLabel}
                </label>
                <div className="rounded-xl flex items-center px-3 py-1 bg-background/80 dark:bg-zinc-900/40 border border-border/80 dark:border-border/40 focus-within:border-purple-500 dark:focus-within:border-purple-400 focus-within:ring-2 focus-within:ring-purple-500/15 transition-all shadow-2xs">
                  <input
                    type="text"
                    value={mcpConfig.endpoint}
                    onChange={(e) => updateMcpConfig("endpoint", e.target.value)}
                    placeholder="http://127.0.0.1:22346/mcp"
                    className="w-full bg-transparent font-mono text-xs text-foreground focus:outline-none h-7"
                  />
                </div>
                <p className="text-[10px] text-muted-foreground">
                  {m.mcpEndpointHint}
                </p>
              </div>

              {/* API Key Input */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-foreground/80 dark:text-muted-foreground flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <KeyIcon className="size-3 text-muted-foreground" />
                    {m.mcpApiKeyLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowMcpKey(!showMcpKey)}
                    className="text-[10px] text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-0.5 cursor-pointer font-medium"
                  >
                    {showMcpKey ? <EyeOffIcon className="size-2.5" /> : <EyeIcon className="size-2.5" />}
                    {showMcpKey ? (isVi ? "Ẩn" : "Hide") : (isVi ? "Hiện" : "Show")}
                  </button>
                </label>
                <div className="rounded-xl flex items-center px-3 py-1 bg-background/80 dark:bg-zinc-900/40 border border-border/80 dark:border-border/40 focus-within:border-purple-500 dark:focus-within:border-purple-400 focus-within:ring-2 focus-within:ring-purple-500/15 transition-all shadow-2xs">
                  <input
                    type={showMcpKey ? "text" : "password"}
                    value={mcpConfig.apiKey || ""}
                    onChange={(e) => updateMcpConfig("apiKey", e.target.value)}
                    placeholder={m.mcpApiKeyPlaceholder}
                    className="w-full bg-transparent font-mono text-xs text-foreground focus:outline-none h-7"
                  />
                </div>
                <p className="text-[10px] text-muted-foreground">
                  {m.mcpApiKeyHint}
                </p>
              </div>

              {/* Auto-Refresh Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-foreground/80 dark:text-muted-foreground flex items-center justify-between">
                  <span>{m.autoRefresh}</span>
                  <span className="font-mono text-purple-600 dark:text-purple-400 font-bold">
                    {autoRefreshSec === 0 ? m.off : `${autoRefreshSec}s`}
                  </span>
                </label>
                <div className="grid grid-cols-6 gap-1">
                  {[0.5, 1, 2, 3, 5, 0].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => updateRefreshSec(sec)}
                      className={cn(
                        "py-1 rounded-xl text-[11px] font-mono border transition-all cursor-pointer",
                        autoRefreshSec === sec
                          ? "bg-purple-600 text-white border-purple-600 font-bold shadow-xs glass-accent-ring"
                          : "glass-chip bg-background/50 hover:bg-muted/40 text-muted-foreground hover:text-foreground dark:bg-transparent border-border/70 dark:border-border/40"
                      )}
                    >
                      {sec === 0 ? m.off : `${sec}s`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Buttons Row */}
              <div className="pt-2 flex items-center gap-2">
                <Button
                  type="button"
                  onClick={handleTestMcp}
                  disabled={isTestingMcp || !mcpConfig.endpoint}
                  className="flex-1 h-9.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold gap-1.5 cursor-pointer shadow-xs"
                >
                  <ZapIcon className="size-3.5" />
                  {isTestingMcp
                    ? m.mcpTestingBtn
                    : (isVi ? "Kiểm tra / Auto-Detect" : m.mcpTestBtn)}
                </Button>

                <Link
                  href="/mt5"
                  onClick={() => setIsOpen(false)}
                  className="glass-chip h-9.5 px-3 rounded-xl bg-background/60 hover:bg-muted/60 text-foreground dark:text-muted-foreground dark:hover:text-foreground dark:hover:bg-zinc-800 text-xs font-semibold flex items-center justify-center gap-1 transition-all border border-border/70 dark:border-border/40 shadow-2xs"
                  title={isVi ? "Mở trang MT5 Monitor đầy đủ" : "Open Full MT5 Monitor"}
                >
                  <span>{m.title}</span>
                  <ExternalLinkIcon className="size-3" />
                </Link>

                <a
                  href="/downloads/MT5_Prop_Monitor_ReadOnly.mq5"
                  download="MT5_Prop_Monitor_ReadOnly.mq5"
                  className="glass-chip h-9.5 px-2.5 rounded-xl bg-background/60 hover:bg-muted/60 text-foreground dark:text-muted-foreground dark:hover:text-foreground dark:hover:bg-zinc-800 text-xs flex items-center justify-center transition-all border border-border/70 dark:border-border/40 shadow-2xs"
                  title={isVi ? "Tải script EA MT5 Monitor" : "Download MT5 EA Script"}
                >
                  <DownloadIcon className="size-3.5" />
                </a>
              </div>
            </div>
          )}

          {/* TAB 2: TELEGRAM BOT & CHANNELS */}
          {activeTab === "telegram" && (
            <div className="space-y-4">
              {/* Master Telegram Toggle */}
              <div className="glass-surface p-3.5 rounded-2xl flex items-center justify-between bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400 flex items-center justify-center">
                    <BellRingIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-semibold text-foreground block">
                      {m.tgEnableToggle}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {tgConfig.enabled
                        ? isVi
                          ? "Đang gửi cảnh báo tự động"
                          : "Alerts are active"
                        : isVi
                          ? "Tạm dừng gửi thông báo"
                          : "Alerts are muted"}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => updateTgConfig("enabled", !tgConfig.enabled)}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none shadow-inner",
                    tgConfig.enabled ? "bg-sky-600 dark:bg-sky-500" : "bg-muted-foreground/30 dark:bg-muted"
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out",
                      tgConfig.enabled ? "translate-x-5" : "translate-x-0"
                    )}
                  />
                </button>
              </div>

              {/* Bot Token Input */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-foreground/80 dark:text-muted-foreground flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <BotIcon className="size-3 text-sky-600 dark:text-sky-400" />
                    {m.tgBotTokenLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowTgToken(!showTgToken)}
                    className="text-[10px] text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-0.5 cursor-pointer font-medium"
                  >
                    {showTgToken ? <EyeOffIcon className="size-2.5" /> : <EyeIcon className="size-2.5" />}
                    {showTgToken ? (isVi ? "Ẩn" : "Hide") : (isVi ? "Hiện" : "Show")}
                  </button>
                </label>
                <div className="rounded-xl flex items-center px-3 py-1 bg-background/80 dark:bg-zinc-900/40 border border-border/80 dark:border-border/40 focus-within:border-sky-500 dark:focus-within:border-sky-400 focus-within:ring-2 focus-within:ring-sky-500/15 transition-all shadow-2xs">
                  <input
                    type={showTgToken ? "text" : "password"}
                    value={tgConfig.botToken || ""}
                    onChange={(e) => updateTgConfig("botToken", e.target.value)}
                    placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
                    className="w-full bg-transparent font-mono text-xs text-foreground focus:outline-none h-7"
                  />
                </div>
                <p className="text-[10px] text-muted-foreground">
                  {m.tgBotTokenHint}
                </p>
              </div>

              {/* Multi-channel Chat IDs List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-foreground/80 dark:text-muted-foreground flex items-center gap-1">
                    <SendIcon className="size-3 text-sky-600 dark:text-sky-400" />
                    {m.tgChatIdsLabel}
                  </label>
                  <div className="flex items-center gap-2">
                    {validChatIds.length > 1 && (
                      <button
                        type="button"
                        onClick={toggleSelectAllChannels}
                        className="text-[10px] text-muted-foreground hover:text-foreground font-medium cursor-pointer"
                      >
                        {selectedChannels.length === validChatIds.length
                          ? isVi
                            ? "Bỏ chọn tất cả"
                            : "Deselect all"
                          : isVi
                            ? "Chọn tất cả"
                            : "Select all"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAddChatId}
                      className="text-[10px] text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 font-semibold flex items-center gap-0.5 cursor-pointer"
                    >
                      <PlusIcon className="size-3" />
                      {m.tgAddChatId}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {currentChatIds.map((cid, idx) => {
                    const clean = cid.trim();
                    const isChecked = selectedChannels.includes(clean) && clean.length > 0;
                    return (
                      <div key={idx} className="rounded-xl p-1.5 flex items-center gap-2 bg-background/80 dark:bg-zinc-900/40 border border-border/80 dark:border-border/40 shadow-2xs">
                        <button
                          type="button"
                          onClick={() => handleToggleChannelActive(cid)}
                          disabled={!clean}
                          className="text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 disabled:opacity-30 cursor-pointer pl-1"
                          title={isChecked ? "Channel Active" : "Channel Muted"}
                        >
                          {isChecked ? (
                            <CheckSquareIcon className="size-4 text-sky-600 dark:text-sky-400" />
                          ) : (
                            <SquareIcon className="size-4 text-zinc-400 dark:text-zinc-600" />
                          )}
                        </button>
                        <input
                          type="text"
                          value={cid}
                          onChange={(e) => handleUpdateChatId(idx, e.target.value)}
                          placeholder="-100xxxxxxxxx or @channel"
                          className="flex-1 bg-transparent font-mono text-xs text-foreground focus:outline-none h-6"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveChatId(idx)}
                          className="h-6 w-6 rounded-lg flex items-center justify-center text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2Icon className="size-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Language Selector (Synchronized with Global App Settings) */}
              <div className="glass-surface p-3 rounded-2xl flex items-center justify-between bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <GlobeIcon className="size-3.5 text-muted-foreground" />
                  {m.tgLangLabel}
                </span>
                <div className="flex gap-1">
                  {(["vi", "en"] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => handleLanguageChange(lang)}
                      className={cn(
                        "px-3 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer",
                        locale === lang
                          ? "bg-sky-600 text-white border-sky-600 shadow-xs"
                          : "glass-chip bg-background/50 hover:bg-muted/40 text-muted-foreground hover:text-foreground dark:bg-transparent border-border/70 dark:border-border/40"
                      )}
                    >
                      {lang === "vi" ? "Tiếng Việt" : "English"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: DATA PUSH & TEST ACTIONS */}
          {activeTab === "dispatch" && (
            <div className="space-y-4">
              {/* Test Alerts Section */}
              <div className="glass-surface p-3.5 rounded-2xl space-y-2.5 bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <FlaskConicalIcon className="size-4 text-purple-600 dark:text-purple-400" />
                    <span className="font-bold text-foreground">
                      {m.tgTestSectionTitle}
                    </span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 font-bold uppercase border border-purple-200 dark:border-purple-500/20 shadow-xs">
                    Test Mode
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {m.tgTestSectionDesc}
                </p>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <Button
                    type="button"
                    onClick={handleTestTelegram}
                    disabled={testLoading || !tgConfig.botToken || !validChatIds.length}
                    className="h-9 px-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 dark:bg-purple-600/20 dark:hover:bg-purple-600/30 dark:text-purple-300 dark:border-purple-500/30 text-[11px] font-semibold gap-1.5 cursor-pointer shadow-xs transition-all min-w-0"
                    title={isVi ? "Gửi tin nhắn văn bản thử nghiệm tới Telegram" : "Send test message to Telegram"}
                  >
                    <ZapIcon className={cn("size-3.5 shrink-0", testLoading && "animate-spin")} />
                    <span className="truncate">{testLoading ? (isVi ? "Đang gửi..." : "Sending...") : (isVi ? "Tin Nhắn Test" : "Test Message")}</span>
                  </Button>

                  <Button
                    type="button"
                    onClick={handleTestChart}
                    disabled={chartLoading || !tgConfig.botToken || !validChatIds.length}
                    className="h-9 px-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 dark:bg-purple-600/20 dark:hover:bg-purple-600/30 dark:text-purple-300 dark:border-purple-500/30 text-[11px] font-semibold gap-1.5 cursor-pointer shadow-xs transition-all min-w-0"
                    title={isVi ? "Gửi ảnh biểu đồ nến demo thử nghiệm tới Telegram" : "Send demo candlestick chart image to Telegram"}
                  >
                    <ImageIcon className={cn("size-3.5 shrink-0", chartLoading && "animate-pulse")} />
                    <span className="truncate">{chartLoading ? (isVi ? "Đang tạo..." : "Generating...") : (isVi ? "Ảnh Chart Demo" : "Chart Demo")}</span>
                  </Button>

                  <Button
                    type="button"
                    onClick={() => handleRunRealDispatch("direct")}
                    disabled={realDispatchLoading || !tgConfig.botToken || !validChatIds.length}
                    className="h-9 px-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 dark:bg-purple-600/20 dark:hover:bg-purple-600/30 dark:text-purple-300 dark:border-purple-500/30 text-[11px] font-semibold gap-1.5 cursor-pointer shadow-xs transition-all min-w-0"
                    title={isVi ? "Gửi thông báo đẩy lệnh trực tiếp thử nghiệm tới Telegram" : "Push direct trade alerts to Telegram"}
                  >
                    <SendHorizonalIcon className="size-3.5 shrink-0" />
                    <span className="truncate">{realDispatchLoading ? (isVi ? "Đang đẩy..." : "Pushing...") : (isVi ? "Bắn Lệnh Test" : "Direct Trade")}</span>
                  </Button>
                </div>
              </div>

              {/* Real MT5 MCP Data Dispatch Section */}
              <div className="glass-surface p-3.5 rounded-2xl space-y-2.5 bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <SendHorizonalIcon className="size-4 text-blue-600 dark:text-blue-400" />
                    <span className="font-bold text-foreground">
                      {m.tgManualPushSectionTitle}
                    </span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold uppercase border border-blue-200 dark:border-blue-500/20 flex items-center gap-1 shadow-xs">
                    <span className="size-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                    Real Data
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {m.tgManualPushSectionDesc}
                </p>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    type="button"
                    onClick={() => handleRunRealDispatch("real_charts")}
                    disabled={realDispatchLoading || !tgConfig.botToken || !validChatIds.length}
                    className="h-9.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold gap-1.5 cursor-pointer shadow-xs min-w-0"
                    title={isVi ? "Gửi biểu đồ nến kèm Entry, SL, TP cho toàn bộ lệnh đang mở" : "Send candlestick chart images for all open positions"}
                  >
                    <ImageIcon className="size-3.5 shrink-0" />
                    <span className="truncate">{isVi ? "Gửi Ảnh Chart Vị Thế" : "Push Real Charts"}</span>
                  </Button>

                  <Button
                    type="button"
                    onClick={() => handleRunRealDispatch("positions")}
                    disabled={realDispatchLoading || !tgConfig.botToken || !validChatIds.length}
                    className="h-9.5 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:hover:bg-blue-500/25 dark:text-blue-300 dark:border-blue-500/30 text-xs font-semibold gap-1.5 cursor-pointer shadow-xs transition-all min-w-0"
                    title={isVi ? "Gửi báo cáo tổng hợp danh sách lệnh đang mở" : "Send open positions summary"}
                  >
                    <SendIcon className="size-3.5 shrink-0" />
                    <span className="truncate">{isVi ? "Báo Cáo Vị Thế Mở" : "Send Open Positions"}</span>
                  </Button>

                  <Button
                    type="button"
                    onClick={() => handleRunRealDispatch("snapshot")}
                    disabled={realDispatchLoading || !tgConfig.botToken || !validChatIds.length}
                    className="h-9.5 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:hover:bg-blue-500/25 dark:text-blue-300 dark:border-blue-500/30 text-xs font-semibold gap-1.5 cursor-pointer shadow-xs transition-all min-w-0"
                    title={isVi ? "Gửi báo cáo nhanh tổng quan tài khoản (Balance, Equity, Margin)" : "Send full account snapshot"}
                  >
                    <TrendingUpIcon className="size-3.5 shrink-0" />
                    <span className="truncate">{isVi ? "Báo Cáo Snapshot" : "Send Full Snapshot"}</span>
                  </Button>

                  <Button
                    type="button"
                    onClick={() => handleRunRealDispatch("growth")}
                    disabled={realDispatchLoading || !tgConfig.botToken || !validChatIds.length}
                    className="h-9.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 dark:text-emerald-300 dark:border-emerald-500/30 text-xs font-semibold gap-1.5 cursor-pointer shadow-xs transition-all min-w-0"
                    title={isVi ? "Gửi biểu đồ đường tăng trưởng tài khoản" : "Send account growth curve chart"}
                  >
                    <BarChart3Icon className="size-3.5 shrink-0" />
                    <span className="truncate">{isVi ? "Đường Tăng Trưởng" : "Growth Curve Chart"}</span>
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: AUTO SIGNALS CONFIGURATION */}
          {activeTab === "signals" && (
            <div className="space-y-4">
              {/* Auto Signals Master Switch */}
              <div className="glass-surface p-3.5 rounded-2xl flex items-center justify-between bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 flex items-center justify-center">
                    <SparklesIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-semibold text-foreground block">
                      {isVi ? "Tự Động Phát Tín Hiệu (Auto Signals)" : "Auto Signal Broadcast Engine"}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {tgConfig.autoSignalEnabled
                        ? isVi
                          ? "Hệ thống tự quét & gửi tín hiệu"
                          : "Signals engine is active"
                        : isVi
                          ? "Tạm dừng phát tín hiệu"
                          : "Signals engine is paused"}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => updateTgConfig("autoSignalEnabled", !tgConfig.autoSignalEnabled)}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none shadow-inner",
                    tgConfig.autoSignalEnabled ? "bg-emerald-600 dark:bg-emerald-500" : "bg-muted-foreground/30 dark:bg-muted"
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out",
                      tgConfig.autoSignalEnabled ? "translate-x-5" : "translate-x-0"
                    )}
                  />
                </button>
              </div>

              {/* Timeframe, Score, Chart Attach Row */}
              <div className="grid grid-cols-3 gap-2">
                {/* Timeframe */}
                <div className="glass-surface p-2.5 rounded-2xl space-y-1 bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                  <label className="text-[10px] font-semibold text-foreground/80 dark:text-muted-foreground block">
                    {isVi ? "Khung quét:" : "Timeframe:"}
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {(["m5", "m15", "m30", "h1"] as const).map((tf) => (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => updateTgConfig("autoSignalTimeframe", tf)}
                        className={cn(
                          "py-1 rounded-lg text-[10px] font-mono uppercase font-bold border transition-all cursor-pointer",
                          (tgConfig.autoSignalTimeframe || "m15") === tf
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                            : "glass-chip bg-background/50 hover:bg-muted/40 text-muted-foreground hover:text-foreground dark:bg-transparent border-border/70 dark:border-border/40"
                        )}
                      >
                        {tf}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Score */}
                <div className="glass-surface p-2.5 rounded-2xl space-y-1 bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                  <label className="text-[10px] font-semibold text-foreground/80 dark:text-muted-foreground block">
                    {isVi ? "Ngưỡng Score:" : "Min Score:"}
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {[65, 70, 75, 80].map((score) => (
                      <button
                        key={score}
                        type="button"
                        onClick={() => updateTgConfig("autoSignalMinScore", score)}
                        className={cn(
                          "py-1 rounded-lg text-[10px] font-mono font-bold border transition-all cursor-pointer",
                          (tgConfig.autoSignalMinScore || 70) === score
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                            : "glass-chip bg-background/50 hover:bg-muted/40 text-muted-foreground hover:text-foreground dark:bg-transparent border-border/70 dark:border-border/40"
                        )}
                      >
                        {score}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Attach Chart */}
                <div className="glass-surface p-2.5 rounded-2xl space-y-1 flex flex-col justify-between bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                  <label className="text-[10px] font-semibold text-foreground/80 dark:text-muted-foreground block">
                    {isVi ? "Vẽ Chart:" : "Chart PNG:"}
                  </label>
                  <button
                    type="button"
                    onClick={() => updateTgConfig("autoSignalSendChart", tgConfig.autoSignalSendChart === false ? true : false)}
                    className={cn(
                      "w-full py-1.5 px-2 rounded-xl border text-[10px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer shadow-2xs",
                      tgConfig.autoSignalSendChart !== false
                        ? "bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-500/20 dark:border-emerald-500/40 dark:text-emerald-300 font-bold"
                        : "bg-background/60 text-muted-foreground border-border/60 dark:glass-inset"
                    )}
                  >
                    <ImageIcon className="size-3" />
                    <span>{tgConfig.autoSignalSendChart !== false ? (isVi ? "Bật" : "On") : (isVi ? "Tắt" : "Off")}</span>
                  </button>
                </div>
              </div>

              {/* Monitored Pairs Selector Grid */}
              <div className="glass-surface p-3.5 rounded-2xl space-y-2 bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-foreground">
                    {isVi ? "Cặp Tiền & Tài Sản Quét Tín Hiệu:" : "Monitored Pairs & Assets:"}
                  </span>
                  <span className="text-[10px] text-muted-foreground font-medium">
                    {(tgConfig.autoSignalPairs || []).length} / {AVAILABLE_AUTO_SIGNAL_PAIRS.length} active
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {AVAILABLE_AUTO_SIGNAL_PAIRS.map((item) => {
                    const activePairs = tgConfig.autoSignalPairs || [
                      "XAUUSD",
                      "EURUSD",
                      "GBPUSD",
                      "USDJPY",
                      "BTCUSD",
                    ];
                    const isSelected = activePairs.includes(item.symbol);
                    return (
                      <button
                        key={item.symbol}
                        type="button"
                        onClick={() => toggleSignalPair(item.symbol)}
                        className={cn(
                          "flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[11px] font-mono border transition-all cursor-pointer shadow-2xs",
                          isSelected
                            ? "bg-emerald-50 border-emerald-400 text-emerald-800 font-bold dark:bg-emerald-500/20 dark:border-emerald-500/50 dark:text-emerald-300 glass-accent-ring"
                            : "bg-background/80 text-muted-foreground hover:text-foreground border-border/70 dark:glass-inset dark:text-muted-foreground dark:hover:text-foreground"
                        )}
                      >
                        <span>{item.symbol}</span>
                        <span className="text-[9px] text-muted-foreground font-sans font-normal">
                          {item.name.split("/")[0].trim()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Action Button: Run Scan Now */}
              <div>
                <Button
                  type="button"
                  onClick={handleRunAutoSignalScan}
                  disabled={autoSignalLoading || !tgConfig.botToken || !validChatIds.length}
                  className="w-full h-9.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-2 cursor-pointer shadow-xs"
                >
                  <SparklesIcon className={cn("size-3.5", autoSignalLoading && "animate-spin")} />
                  <span>
                    {autoSignalLoading
                      ? (isVi ? "Đang quét và bắn tín hiệu..." : "Scanning & Dispatching...")
                      : (isVi
                          ? `Bắn Tín Hiệu Ngay (Quét ${(tgConfig.autoSignalPairs || []).length} Cặp)`
                          : `Dispatch Signals Now (Scan ${(tgConfig.autoSignalPairs || []).length} Pairs)`)}
                  </span>
                </Button>
              </div>

              {/* Auto Signal Results preview */}
              {autoSignalResults && autoSignalResults.length > 0 && (
                <div className="glass-surface p-3 rounded-2xl space-y-1.5 bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                  <span className="font-bold text-foreground block mb-1">
                    {isVi ? "Kết quả quét tín hiệu gần nhất:" : "Latest Scan Results:"}
                  </span>
                  <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                    {autoSignalResults.map((res, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[11px] py-1 border-b glass-hairline last:border-b-0">
                        <div className="flex items-center gap-2 font-mono">
                          <span className="font-bold text-foreground">{res.symbol}</span>
                          <span className="text-muted-foreground">({res.timeframe})</span>
                          <span
                            className={cn(
                              "px-1.5 py-0.2 rounded text-[10px] font-bold uppercase",
                              res.stance === "buy" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-400" : res.stance === "sell" ? "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-400" : "bg-muted text-muted-foreground"
                            )}
                          >
                            {res.stance} ({res.score}/100)
                          </span>
                        </div>
                        <span className={cn("font-medium", res.dispatched ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-muted-foreground")}>
                          {res.dispatched ? (isVi ? "✓ Đã gửi" : "✓ Sent") : (res.reason || (isVi ? "Chưa đủ điểm" : "Skipped"))}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: MESSAGE DISPLAY & NOTIFICATION TRIGGERS */}
          {activeTab === "display" && (
            <div className="space-y-4">
              {/* Event Triggers Container */}
              <div className="glass-surface p-3.5 rounded-2xl space-y-2 bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                <span className="font-bold text-foreground flex items-center gap-1.5 text-xs">
                  <BellRingIcon className="size-3.5 text-sky-600 dark:text-sky-400" />
                  {m.tgSectionEvents}
                </span>

                <div className="space-y-1">
                  <ToggleSettingRow
                    label={m.tgNotifyOpening}
                    checked={tgConfig.notifyTradeOpening}
                    onChange={(v) => updateTgConfig("notifyTradeOpening", v)}
                  />
                  <ToggleSettingRow
                    label={m.tgNotifyClosing}
                    checked={tgConfig.notifyTradeClosing}
                    onChange={(v) => updateTgConfig("notifyTradeClosing", v)}
                  />
                  <ToggleSettingRow
                    label={m.tgNotifyTpMod}
                    checked={tgConfig.notifyTpModifications}
                    onChange={(v) => updateTgConfig("notifyTpModifications", v)}
                  />
                  <ToggleSettingRow
                    label={m.tgNotifySlMod}
                    checked={tgConfig.notifySlModifications}
                    onChange={(v) => updateTgConfig("notifySlModifications", v)}
                  />
                  <ToggleSettingRow
                    label={isVi ? "Đóng lệnh từng phần (Partial Close)" : "Notify Partial Close"}
                    checked={tgConfig.showPartialClose}
                    onChange={(v) => updateTgConfig("showPartialClose", v)}
                  />
                  <ToggleSettingRow
                    label={isVi ? "Chỉ gửi khi có đủ cả TP & SL" : "Require Both TP & SL to notify"}
                    checked={tgConfig.requireBothTpSlToNotify}
                    onChange={(v) => updateTgConfig("requireBothTpSlToNotify", v)}
                  />
                  <ToggleSettingRow
                    label={isVi ? "Chỉnh sửa tin cũ khi sửa SL/TP" : "Edit existing message on SL/TP changes"}
                    checked={tgConfig.editMessageOnSlTpChange}
                    onChange={(v) => updateTgConfig("editMessageOnSlTpChange", v)}
                  />
                </div>
              </div>

              {/* Message Content & Visuals Container */}
              <div className="glass-surface p-3.5 rounded-2xl space-y-2 bg-card/70 dark:bg-transparent border-border/70 dark:border-border/40 shadow-xs">
                <span className="font-bold text-foreground flex items-center gap-1.5 text-xs">
                  <EyeIcon className="size-3.5 text-purple-600 dark:text-purple-400" />
                  {m.tgSectionDisplay}
                </span>

                <div className="space-y-1">
                  <ToggleSettingRow
                    label={m.tgShowPositionChart}
                    checked={tgConfig.showPositionChart !== false}
                    onChange={(v) => updateTgConfig("showPositionChart", v)}
                  />
                  <ToggleSettingRow
                    label={m.tgShowVolume}
                    checked={tgConfig.showVolume}
                    onChange={(v) => updateTgConfig("showVolume", v)}
                  />
                  <ToggleSettingRow
                    label={m.tgShowStopLoss}
                    checked={tgConfig.showStopLoss}
                    onChange={(v) => updateTgConfig("showStopLoss", v)}
                  />
                  <ToggleSettingRow
                    label={m.tgShowTakeProfit}
                    checked={tgConfig.showTakeProfit}
                    onChange={(v) => updateTgConfig("showTakeProfit", v)}
                  />
                  <ToggleSettingRow
                    label={m.tgShowTradeId}
                    checked={tgConfig.showTradeId}
                    onChange={(v) => updateTgConfig("showTradeId", v)}
                  />
                  <ToggleSettingRow
                    label={m.tgShowComment}
                    checked={tgConfig.showComment}
                    onChange={(v) => updateTgConfig("showComment", v)}
                  />
                  <ToggleSettingRow
                    label={isVi ? "Hiển thị Lãi/Lỗ ròng (Net Profit/Loss $)" : "Show Net Profit/Loss ($)"}
                    checked={tgConfig.showNetProfitLoss}
                    onChange={(v) => updateTgConfig("showNetProfitLoss", v)}
                  />
                  <ToggleSettingRow
                    label={m.tgShowAccountSummaryOnClose}
                    checked={tgConfig.showAccountSummaryOnClose}
                    onChange={(v) => updateTgConfig("showAccountSummaryOnClose", v)}
                  />
                  <ToggleSettingRow
                    label={m.tgShowTotalAccountPnl}
                    checked={tgConfig.showTotalAccountPnl}
                    onChange={(v) => updateTgConfig("showTotalAccountPnl", v)}
                  />
                  <ToggleSettingRow
                    label={m.tgShowEmoji}
                    checked={tgConfig.showEmoji}
                    onChange={(v) => updateTgConfig("showEmoji", v)}
                  />
                  <ToggleSettingRow
                    label={isVi ? "Sử dụng Múi giờ Địa phương (UTC+7)" : "Use Local Timezone (UTC+7)"}
                    checked={tgConfig.useLocalTimezone}
                    onChange={(v) => updateTgConfig("useLocalTimezone", v)}
                  />
                  <ToggleSettingRow
                    label={isVi ? "Trả lời theo chuỗi (Reply to Thread)" : "Reply to Message Thread"}
                    checked={tgConfig.replyToThread}
                    onChange={(v) => updateTgConfig("replyToThread", v)}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Liquid Glass Footer */}
        <div className="relative z-10 flex items-center justify-between border-t glass-hairline px-4 py-2.5 glass-nav shrink-0 text-[11px] bg-card/60 dark:bg-transparent">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <ShieldCheckIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{isVi ? "Đồng bộ an toàn với máy chủ MT5" : "Auto-synced with MT5 Worker"}</span>
          </div>

          <Link
            href="/mt5"
            onClick={() => setIsOpen(false)}
            className="text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>{isVi ? "Mở MT5 Monitor đầy đủ" : "Full MT5 Monitor"}</span>
            <ExternalLinkIcon className="size-3" />
          </Link>
        </div>
      </div>
    </>
  );
}

function ToggleSettingRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <div className="px-2.5 py-1.5 flex items-center justify-between rounded-xl hover:bg-muted/40 transition-colors">
      <span className="text-[11px] font-medium text-foreground">{label}</span>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none shadow-inner",
          checked ? "bg-sky-600 dark:bg-sky-500" : "bg-muted-foreground/30 dark:bg-muted"
        )}
      >
        <span
          className={cn(
            "pointer-events-none inline-block size-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out",
            checked ? "translate-x-4" : "translate-x-0"
          )}
        />
      </button>
    </div>
  );
}
