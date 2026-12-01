"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { BlogPost } from "@/lib/blog/posts-data";

export type BlogReaderFont = "serif" | "sans";
export type BlogReaderSize = "sm" | "md" | "lg";
export type BlogTocVariant = "contour" | "rail";

export interface BlogReaderPrefs {
  fontFamily: BlogReaderFont;
  fontSize: BlogReaderSize;
  tocVariant: BlogTocVariant;
  focusMode: boolean;
}

export const DEFAULT_BLOG_READER_PREFS: BlogReaderPrefs = {
  fontFamily: "serif",
  fontSize: "md",
  tocVariant: "contour",
  focusMode: false,
};

const READER_PREFS_STORAGE_KEY = "charterm:blog-reader-prefs";

interface BlogReaderPrefsContextValue {
  prefs: BlogReaderPrefs;
  setFontFamily: (font: BlogReaderFont) => void;
  setFontSize: (size: BlogReaderSize) => void;
  setTocVariant: (variant: BlogTocVariant) => void;
  setFocusMode: (focus: boolean) => void;
  toggleFocusMode: () => void;
}

const BlogReaderPrefsContext = createContext<BlogReaderPrefsContextValue>({
  prefs: DEFAULT_BLOG_READER_PREFS,
  setFontFamily: () => {},
  setFontSize: () => {},
  setTocVariant: () => {},
  setFocusMode: () => {},
  toggleFocusMode: () => {},
});

function sanitizePrefs(raw: unknown): BlogReaderPrefs {
  if (!raw || typeof raw !== "object") return DEFAULT_BLOG_READER_PREFS;
  const obj = raw as Record<string, unknown>;
  return {
    fontFamily: obj.fontFamily === "sans" ? "sans" : "serif",
    fontSize: obj.fontSize === "sm" || obj.fontSize === "lg" ? obj.fontSize : "md",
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
        setPrefs(sanitizePrefs(JSON.parse(saved)));
      }
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(READER_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      /* ignore */
    }
  }, [prefs, hydrated]);

  const setFontFamily = useCallback((fontFamily: BlogReaderFont) => {
    setPrefs((prev) => ({ ...prev, fontFamily }));
  }, []);

  const setFontSize = useCallback((fontSize: BlogReaderSize) => {
    setPrefs((prev) => ({ ...prev, fontSize }));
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
      setFontFamily,
      setFontSize,
      setTocVariant,
      setFocusMode,
      toggleFocusMode,
    }),
    [prefs, setFontFamily, setFontSize, setTocVariant, setFocusMode, toggleFocusMode],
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
  post: BlogPost | null;
  scrollerEl: HTMLElement | null;
}

export const BlogPostMetaContext = createContext<BlogPostMetaContextValue>({
  post: null,
  scrollerEl: null,
});

export function useBlogPostMeta() {
  return useContext(BlogPostMetaContext);
}
