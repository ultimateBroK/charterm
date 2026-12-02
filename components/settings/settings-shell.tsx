"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Dialog } from "@/components/panelui/dialog";
import { ScrollArea } from "@/components/panelui/scroll-area";
import { Sheet } from "@/components/panelui/sheet";
import { useI18n } from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";
import {
  resolveInitialDeck,
  type SettingsDeckId,
  type SettingsSearchEntry,
  type SettingsTab,
} from "./settings-types";
import { SettingsHeader } from "./settings-header";
import {
  SettingsDesktopRail,
  SettingsMobileDock,
  SettingsTabletBar,
  useSettingsDeckItems,
} from "./settings-nav";
import { DeskDisplayDeck } from "./decks/desk-display-deck";
import { AiCopilotDeck } from "./decks/ai-copilot-deck";
import { AudioStudioDeck } from "./decks/audio-studio-deck";
import { Mt5BridgeDeck, TelegramBotDeck } from "./decks/integrations-decks";

export type SettingsShellMode = "drawer" | "dialog" | "sheet" | "inline";

export type SettingsShellProps = {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
  modelId: string;
  defaultTab?: SettingsTab;
  defaultDeck?: SettingsDeckId;
  mode?: SettingsShellMode;
  isDesktop?: boolean;
  isMobile?: boolean;
  onClose?: () => void;
};

const DECK_ORDER: readonly SettingsDeckId[] = ["desk", "ai", "audio", "mt5", "telegram"];

export function SettingsShell({
  settings,
  onChange,
  modelId,
  defaultTab = "general",
  defaultDeck,
  mode = "drawer",
  isDesktop = true,
  isMobile,
  onClose,
}: SettingsShellProps) {
  const { t } = useI18n();
  const [activeDeck, setActiveDeck] = useState<SettingsDeckId>(() =>
    resolveInitialDeck(defaultDeck, defaultTab),
  );
  const [audioChannel, setAudioChannel] = useState<"mt5" | "playbook">("mt5");
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedSection, setHighlightedSection] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const deckItems = useSettingsDeckItems(settings);
  const resolvedIsMobile = isMobile ?? mode === "sheet";
  const showBottomGrabber = mode === "sheet";

  const scrollToSection = useCallback((sectionId: string) => {
    if (highlightTimerRef.current) {
      window.clearTimeout(highlightTimerRef.current);
    }
    setHighlightedSection(sectionId);
    window.setTimeout(() => {
      const target = stageRef.current?.querySelector<HTMLElement>(
        `[data-setting-section="${sectionId}"]`,
      );
      target?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedSection(null);
    }, 1500);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const handleJumpToResult = useCallback(
    (entry: SettingsSearchEntry) => {
      setActiveDeck(entry.deck);
      if (entry.sectionId === "audio-playbook") {
        setAudioChannel("playbook");
      } else if (entry.sectionId === "audio-mt5") {
        setAudioChannel("mt5");
      }
      scrollToSection(entry.sectionId);
    },
    [scrollToSection],
  );

  // Keyboard navigation inside Command Deck: "/" focuses search, "1-5" switches deck
  useEffect(() => {
    if (mode === "inline") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        Boolean(target?.isContentEditable);

      if (e.key === "/" && !isTyping && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (!isTyping && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < DECK_ORDER.length) {
          e.preventDefault();
          setActiveDeck(DECK_ORDER[idx]);
          stageRef.current?.scrollTo({ top: 0, behavior: "instant" });
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode]);

  const handleSelectDeck = (next: SettingsDeckId) => {
    setActiveDeck(next);
    stageRef.current?.scrollTo({ top: 0, behavior: "instant" });
  };

  const innerContent = (
    <div
      data-testid="settings-command-deck"
      data-drawer-content={mode === "drawer" || mode === "sheet" ? "" : undefined}
      className={cn(
        "flex h-full min-h-0 w-full flex-col overflow-hidden text-foreground",
        mode === "inline" ? "bg-popover dark:bg-background" : "bg-transparent",
      )}
    >
      {/* Mobile swipe grabber hint */}
      {showBottomGrabber && (
        <div
          aria-hidden="true"
          className="flex shrink-0 justify-center pt-2 pb-1 bg-card/80"
        >
          <span className="h-1 w-10 rounded-full bg-muted-foreground/35" />
        </div>
      )}

      <SettingsHeader
        settings={settings}
        onChange={onChange}
        activeDeck={activeDeck}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onJumpToResult={handleJumpToResult}
        onClose={onClose}
        isMobile={resolvedIsMobile}
        searchInputRef={searchInputRef}
      />

      {/* Tablet top deck bar (640px - 1023px) */}
      <SettingsTabletBar
        items={deckItems}
        activeDeck={activeDeck}
        onSelect={handleSelectDeck}
      />

      {/* Middle body: Desktop Left Rail + Main Scrollable Content Stage */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row overflow-hidden">
        <SettingsDesktopRail
          items={deckItems}
          activeDeck={activeDeck}
          onSelect={handleSelectDeck}
        />

        <ScrollArea
          viewportRef={stageRef}
          className="flex-1 min-w-0 min-h-0"
          viewportClassName="@container overscroll-contain px-3.5 py-3 sm:px-5 sm:py-3.5"
        >
          <main className="min-w-0">
            <div
              key={activeDeck}
              className="mx-auto w-full max-w-[840px] min-w-0 pb-1 animate-[charterm-panel-enter_150ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none"
            >
                {activeDeck === "desk" && (
                  <DeskDisplayDeck
                    settings={settings}
                    onChange={onChange}
                    highlightedSection={highlightedSection}
                  />
                )}
                {activeDeck === "ai" && (
                  <AiCopilotDeck
                    settings={settings}
                    onChange={onChange}
                    modelId={modelId}
                    highlightedSection={highlightedSection}
                  />
                )}
                {activeDeck === "audio" && (
                  <AudioStudioDeck
                    settings={settings}
                    onChange={onChange}
                    channel={audioChannel}
                    onChannelChange={setAudioChannel}
                    highlightedSection={highlightedSection}
                  />
                )}
                {activeDeck === "mt5" && (
                  <Mt5BridgeDeck highlightedSection={highlightedSection} />
                )}
                {activeDeck === "telegram" && (
                  <TelegramBotDeck
                    isDesktop={isDesktop}
                    highlightedSection={highlightedSection}
                  />
                )}
            </div>
          </main>
        </ScrollArea>
      </div>

      {/* Mobile thumb-first bottom dock (< 640px) */}
      <SettingsMobileDock
        items={deckItems}
        activeDeck={activeDeck}
        onSelect={handleSelectDeck}
      />
    </div>
  );

  if (mode === "inline") {
    return (
      <div className="w-full h-full min-h-0 overflow-hidden rounded-2xl border border-border">
        {innerContent}
      </div>
    );
  }

  if (mode === "drawer") {
    return (
      <Sheet.Content
        detached={true}
        showClose={false}
        showGrabber={false}
        blur={false}
        data-settings-door="right"
        className={cn(
          "w-[min(calc(100vw-1rem),440px)] sm:w-[min(calc(100vw-1.5rem),780px)] lg:w-[min(calc(100vw-2rem),960px)] max-w-none h-full rounded-[24px] p-0 overflow-hidden",
          "border border-border-strong/80 bg-card/78 dark:bg-popover/72 backdrop-blur-xl backdrop-saturate-150 shadow-[var(--btn-frosted-shadow)]",
        )}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1.5 top-1/2 z-30 hidden sm:block h-10 w-1 -translate-y-1/2 rounded-full bg-muted-foreground/25"
        />
        <Sheet.Title className="sr-only">{t.settings.title}</Sheet.Title>
        <Sheet.Description className="sr-only">{t.settings.description}</Sheet.Description>
        {innerContent}
      </Sheet.Content>
    );
  }

  if (mode === "sheet") {
    return (
      <Sheet.Content
        detached={true}
        showClose={false}
        showGrabber={false}
        className={cn(
          "h-[92dvh] max-h-[92dvh] w-full max-w-none rounded-[28px] p-0 overflow-hidden",
          "border border-border-strong/80 bg-card/78 dark:bg-popover/72 backdrop-blur-xl backdrop-saturate-150 shadow-[var(--btn-frosted-shadow)]",
        )}
      >
        <Sheet.Title className="sr-only">{t.settings.title}</Sheet.Title>
        <Sheet.Description className="sr-only">{t.settings.description}</Sheet.Description>
        {innerContent}
      </Sheet.Content>
    );
  }

  return (
    <Dialog.Content
      variant="plain"
      showClose={false}
      blur={true}
      className={cn(
        "w-[min(96vw,1060px)] max-w-[1060px] h-[min(88dvh,760px)] max-h-[calc(100dvh-2rem)]",
        "p-0 rounded-[24px] overflow-hidden border border-border-strong/80 bg-card/78 dark:bg-popover/72 backdrop-blur-xl backdrop-saturate-150 shadow-[var(--btn-frosted-shadow)]",
      )}
    >
      <Dialog.Title className="sr-only">{t.settings.title}</Dialog.Title>
      <Dialog.Description className="sr-only">{t.settings.description}</Dialog.Description>
      {innerContent}
    </Dialog.Content>
  );
}
