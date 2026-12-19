"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type { BlogPost } from "@/lib/blog/posts-data";

export type BlogReaderSize = "sm" | "md" | "lg";
export type BlogReaderFont = "sans" | "serif";
export type BlogReaderSurface = "obsidian" | "charcoal" | "warm";
export type BlogTocVariant = "contour" | "rail";

export interface BlogReaderPrefs {
  fontSize: BlogReaderSize;
  fontFamily: BlogReaderFont;
  surface: BlogReaderSurface;
  paragraphFocus: boolean;
  tocVariant: BlogTocVariant;
  focusMode: boolean;
}

export const DEFAULT_BLOG_READER_PREFS: BlogReaderPrefs = {
  fontSize: "md",
  fontFamily: "sans",
  surface: "obsidian",
  paragraphFocus: false,
  tocVariant: "contour",
  focusMode: false,
};

const READER_PREFS_STORAGE_KEY = "charterm:blog-reader-prefs";
const READER_PREFS_VERSION = 2;

interface BlogReaderPrefsContextValue {
  prefs: BlogReaderPrefs;
  setFontSize: (size: BlogReaderSize) => void;
  setFontFamily: (font: BlogReaderFont) => void;
  setSurface: (surface: BlogReaderSurface) => void;
  setParagraphFocus: (enabled: boolean) => void;
  toggleParagraphFocus: () => void;
  setTocVariant: (variant: BlogTocVariant) => void;
  setFocusMode: (focus: boolean) => void;
  toggleFocusMode: () => void;
}

const BlogReaderPrefsContext = createContext<BlogReaderPrefsContextValue>({
  prefs: DEFAULT_BLOG_READER_PREFS,
  setFontSize: () => {},
  setFontFamily: () => {},
  setSurface: () => {},
  setParagraphFocus: () => {},
  toggleParagraphFocus: () => {},
  setTocVariant: () => {},
  setFocusMode: () => {},
  toggleFocusMode: () => {},
});

export function sanitizeBlogReaderPrefs(raw: unknown): BlogReaderPrefs {
  if (!raw || typeof raw !== "object") return DEFAULT_BLOG_READER_PREFS;
  const obj = raw as Record<string, unknown>;
  const version = typeof obj.v === "number" ? obj.v : 1;
  let surface: BlogReaderSurface =
    obj.surface === "obsidian" || obj.surface === "charcoal" || obj.surface === "warm"
      ? obj.surface
      : "obsidian";
  if (version < READER_PREFS_VERSION && obj.surface === "charcoal") {
    surface = "obsidian";
  }
  return {
    fontSize: obj.fontSize === "sm" || obj.fontSize === "lg" ? obj.fontSize : "md",
    fontFamily: obj.fontFamily === "sans" || obj.fontFamily === "serif" ? obj.fontFamily : DEFAULT_BLOG_READER_PREFS.fontFamily,
    surface,
    paragraphFocus: Boolean(obj.paragraphFocus),
    tocVariant: "contour",
    focusMode: Boolean(obj.focusMode),
  };
}

export function BlogReaderPrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<BlogReaderPrefs>(DEFAULT_BLOG_READER_PREFS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(READER_PREFS_STORAGE_KEY);
      if (saved) {
        setPrefs(sanitizeBlogReaderPrefs(JSON.parse(saved)));
      }
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        READER_PREFS_STORAGE_KEY,
        JSON.stringify({ ...prefs, v: READER_PREFS_VERSION }),
      );
    } catch {
      /* ignore */
    }
  }, [prefs, hydrated]);

  const setFontSize = useCallback((fontSize: BlogReaderSize) => {
    setPrefs((prev) => ({ ...prev, fontSize }));
  }, []);

  const setFontFamily = useCallback((fontFamily: BlogReaderFont) => {
    setPrefs((prev) => ({ ...prev, fontFamily }));
  }, []);

  const setSurface = useCallback((surface: BlogReaderSurface) => {
    setPrefs((prev) => ({ ...prev, surface }));
  }, []);

  const setParagraphFocus = useCallback((paragraphFocus: boolean) => {
    setPrefs((prev) => ({ ...prev, paragraphFocus }));
  }, []);

  const toggleParagraphFocus = useCallback(() => {
    setPrefs((prev) => ({ ...prev, paragraphFocus: !prev.paragraphFocus }));
  }, []);

  const setTocVariant = useCallback((tocVariant: BlogTocVariant) => {
    setPrefs((prev) => ({ ...prev, tocVariant }));
  }, []);

  const setFocusMode = useCallback((focusMode: boolean) => {
    setPrefs((prev) => ({ ...prev, focusMode }));
  }, []);

  const toggleFocusMode = useCallback(() => {
    setPrefs((prev) => ({ ...prev, focusMode: !prev.focusMode }));
  }, []);

  const value = useMemo(
    () => ({
      prefs,
      setFontSize,
      setFontFamily,
      setSurface,
      setParagraphFocus,
      toggleParagraphFocus,
      setTocVariant,
      setFocusMode,
      toggleFocusMode,
    }),
    [
      prefs,
      setFontSize,
      setFontFamily,
      setSurface,
      setParagraphFocus,
      toggleParagraphFocus,
      setTocVariant,
      setFocusMode,
      toggleFocusMode,
    ],
  );

  return (
    <BlogReaderPrefsContext.Provider value={value}>
      {children}
    </BlogReaderPrefsContext.Provider>
  );
}

export function useBlogReaderPrefs() {
  return useContext(BlogReaderPrefsContext);
}

export interface BlogPostMetaContextValue {
  railHost?: HTMLElement | null;
  post: BlogPost | null;
  scrollerEl: HTMLElement | null;
  progressBarRef?: RefObject<HTMLDivElement | null>;
}

export const BlogPostMetaContext = createContext<BlogPostMetaContextValue>({
  post: null,
  scrollerEl: null,
  progressBarRef: undefined,
});

export function useBlogPostMeta() {
  return useContext(BlogPostMetaContext);
}
