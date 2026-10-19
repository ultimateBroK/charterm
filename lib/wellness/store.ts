import { Store } from "@tanstack/store";
import { useStore } from "@tanstack/react-store";
import type { BreathPattern, WalkLog, PostureStretchItem, ZenTheme } from "./types";

export const BREATH_PATTERNS: BreathPattern[] = [
  {
    id: "box-breathing",
    name: "Cân Bằng Tâm Trí (4-4-4-4)",
    description: "Kỹ thuật thở cân bằng hệ thần kinh, giải tỏa căng thẳng và duy trì sự tĩnh lặng.",
    inhaleSec: 4,
    holdInSec: 4,
    exhaleSec: 4,
    holdOutSec: 4,
    totalCycles: 5,
    category: "calm",
  },
  {
    id: "relaxing-478",
    name: "Thở Thả Lỏng Deep Calm (4-7-8)",
    description: "Nhịp thở xoa dịu giấc ngủ và thả lỏng toàn bộ các nhóm cơ trên cơ thể.",
    inhaleSec: 4,
    holdInSec: 7,
    exhaleSec: 8,
    holdOutSec: 0,
    totalCycles: 4,
    category: "calm",
  },
  {
    id: "panic-reset",
    name: "Hơi Thở Xoa Dịu (Cool-Down)",
    description: "Bài thở nhịp dài giúp hạ nhịp tim, xoa dịu cảm xúc tức thì khi gặp căng thẳng.",
    inhaleSec: 4,
    holdInSec: 2,
    exhaleSec: 6,
    holdOutSec: 2,
    totalCycles: 6,
    category: "panic-reset",
  },
  {
    id: "deep-focus",
    name: "Tỉnh Táo & Tập Trung (4-6)",
    description: "Cung cấp lượng Oxy dồi dào cho não bộ, tạo sự minh mẫn trước khi làm việc.",
    inhaleSec: 4,
    holdInSec: 0,
    exhaleSec: 6,
    holdOutSec: 0,
    totalCycles: 6,
    category: "focus",
  },
];

export const POSTURE_STRETCHES: PostureStretchItem[] = [
  { id: "p1", title: "Thẳng lưng & Thả lỏng vai", description: "Hạ hai vai xuống xa tai, cuộn vai nhẹ ra sau và hít sâu.", durationSec: 20, completed: false },
  { id: "p2", title: "Xoay cằm & Kéo dãn cơ cổ", description: "Xoay cằm nhẹ nhàng sang hai bên, giữ mỗi bên 10 giây.", durationSec: 20, completed: false },
  { id: "p3", title: "Thả lỏng cơ mặt & Nhắm mắt 20s", description: "Mở nhẹ khuôn miệng thả lỏng cơ hàm, nhắm mắt và nhìn vào khoảng không tối.", durationSec: 20, completed: false },
  { id: "p4", title: "Xoay nhẹ cổ tay & Ngón tay", description: "Đan các ngón tay và xoay tròn hai cổ tay mềm mại.", durationSec: 20, completed: false },
];

export interface WellnessState {
  walkLogs: WalkLog[];
  completedStretches: string[];
  eyeCareTimerEnabled: boolean;
  eyeCareIntervalMins: number;
  zenTheme: ZenTheme;

  // Actions
  addWalkLog: (log: WalkLog) => void;
  deleteWalkLog: (id: string) => void;
  toggleStretch: (id: string) => void;
  resetStretches: () => void;
  setEyeCareTimerEnabled: (enabled: boolean) => void;
  setZenTheme: (theme: ZenTheme) => void;
}

const STORAGE_KEY = "trader-wellness-store";

function loadPersistedState(): Partial<WellnessState> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      "state" in parsed &&
      parsed.state &&
      typeof parsed.state === "object"
    ) {
      return parsed.state as Partial<WellnessState>;
    }
    return parsed as Partial<WellnessState>;
  } catch {
    return {};
  }
}

const persisted = loadPersistedState();

export const wellnessStore = new Store<WellnessState>({
  walkLogs: persisted.walkLogs ?? [],
  completedStretches: persisted.completedStretches ?? [],
  eyeCareTimerEnabled: persisted.eyeCareTimerEnabled ?? true,
  eyeCareIntervalMins: persisted.eyeCareIntervalMins ?? 20,
  zenTheme: persisted.zenTheme ?? "sage",

  addWalkLog: (log) =>
    wellnessStore.setState((state) => ({
      ...state,
      walkLogs: [log, ...state.walkLogs],
    })),

  deleteWalkLog: (id) =>
    wellnessStore.setState((state) => ({
      ...state,
      walkLogs: state.walkLogs.filter((w) => w.id !== id),
    })),

  toggleStretch: (id) =>
    wellnessStore.setState((state) => ({
      ...state,
      completedStretches: state.completedStretches.includes(id)
        ? state.completedStretches.filter((s) => s !== id)
        : [...state.completedStretches, id],
    })),

  resetStretches: () =>
    wellnessStore.setState((state) => ({
      ...state,
      completedStretches: [],
    })),

  setEyeCareTimerEnabled: (enabled) =>
    wellnessStore.setState((state) => ({
      ...state,
      eyeCareTimerEnabled: enabled,
    })),

  setZenTheme: (theme) =>
    wellnessStore.setState((state) => ({
      ...state,
      zenTheme: theme,
    })),
});

if (typeof window !== "undefined") {
  wellnessStore.subscribe((state) => {
    try {
      const payload = {
        state: {
          walkLogs: state.walkLogs,
          completedStretches: state.completedStretches,
          eyeCareTimerEnabled: state.eyeCareTimerEnabled,
          eyeCareIntervalMins: state.eyeCareIntervalMins,
          zenTheme: state.zenTheme,
        },
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {}
  });
}

export function useWellnessStore<T = WellnessState>(
  selector: (state: WellnessState) => T = (s) => s as unknown as T,
): T {
  return useStore(wellnessStore, selector);
}

useWellnessStore.getState = () => wellnessStore.state;
useWellnessStore.setState = (
  updater: Partial<WellnessState> | ((prev: WellnessState) => Partial<WellnessState>),
) => {
  wellnessStore.setState((prev) => {
    const next = typeof updater === "function" ? updater(prev) : updater;
    return { ...prev, ...next };
  });
};
useWellnessStore.subscribe = wellnessStore.subscribe.bind(wellnessStore);
