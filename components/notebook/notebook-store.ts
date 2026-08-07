import { create } from "zustand";
import { persist } from "zustand/middleware";

export type NotebookEntry = {
  date: string;
  content: string;
  updatedAt: string;
};

export type NotebookState = {
  entries: Record<string, NotebookEntry>;
  searchQuery: string;

  getEntry: (date: string) => NotebookEntry;
  setEntry: (date: string, content: string) => void;
  deleteEntry: (date: string) => void;
  getDates: () => string[];
  setSearchQuery: (query: string) => void;
  searchEntries: () => NotebookEntry[];
};

export function todayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDateDisplay(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  const day = d.getDate();
  const month = d.getMonth() + 1;
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatDateWeekday(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  const days = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  return days[d.getDay()];
}

export const useNotebookStore = create<NotebookState>()(
  persist(
    (set, get) => ({
      entries: {},
      searchQuery: "",

      getEntry: (date) => {
        const entry = get().entries[date];
        if (entry) return entry;
        return {
          date,
          content: "",
          updatedAt: new Date().toISOString(),
        };
      },

      setEntry: (date, content) => {
        const entry: NotebookEntry = {
          date,
          content,
          updatedAt: new Date().toISOString(),
        };
        set((s) => ({
          entries: { ...s.entries, [date]: entry },
        }));
      },

      deleteEntry: (date) => {
        set((s) => {
          const next = { ...s.entries };
          delete next[date];
          return { entries: next };
        });
      },

      getDates: () => {
        return Object.keys(get().entries).sort().reverse();
      },

      setSearchQuery: (query) => set({ searchQuery: query }),

      searchEntries: () => {
        const { entries, searchQuery } = get();
        const q = searchQuery.toLowerCase().trim();
        if (!q) return Object.values(entries).sort(
          (a, b) => b.date.localeCompare(a.date),
        );
        return Object.values(entries)
          .filter(
            (e) =>
              e.content.toLowerCase().includes(q) ||
              formatDateDisplay(e.date).includes(q),
          )
          .sort((a, b) => b.date.localeCompare(a.date));
      },
    }),
    {
      name: "chart-lab-notebook",
      partialize: (state) => ({ entries: state.entries }),
    },
  ),
);
