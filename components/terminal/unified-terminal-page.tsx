"use client";

import { useEffect, useState, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { AnalyzePage } from "@/components/desk/analyze-page";
import { ForecastPageComponent } from "@/components/desk/forecast-page";
import { OverviewPage } from "@/components/desk/overview-page";
import { WatchlistPage } from "@/components/desk/watchlist-page";
import { CommandPalette } from "./command-palette";

export function UnifiedTerminalPage() {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const router = useRouter();

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  const activeTab = useMemo(() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "forecast" || tabParam === "scenarios" || pathname === "/forecast") {
      return "forecast";
    }
    if (tabParam === "overview" || tabParam === "market" || pathname === "/overview") {
      return "overview";
    }
    if (tabParam === "watchlist" || tabParam === "matrix" || pathname === "/watchlist") {
      return "watchlist";
    }
    return "analyze";
  }, [pathname, searchParams]);

  const handleSelectSymbol = (newSymbol: string) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : "");
    params.set("symbol", newSymbol.toUpperCase());
    router.replace(`?${params.toString()}`);
  };

  const handleSelectTimeframe = (newTf: string) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : "");
    params.set("tf", newTf.toLowerCase());
    router.replace(`?${params.toString()}`);
  };

  // Listen for Ctrl+K globally
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="flex flex-col space-y-2 pb-4">
      {/* Global Command Palette */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onSelectSymbol={handleSelectSymbol}
        onSelectTimeframe={handleSelectTimeframe}
      />

      {/* Render active subpage view directly */}
      {activeTab === "analyze" && <AnalyzePage />}
      {activeTab === "forecast" && <ForecastPageComponent />}
      {activeTab === "overview" && <OverviewPage />}
      {activeTab === "watchlist" && <WatchlistPage />}
    </div>
  );
}
