import { create } from "zustand";
import { persist } from "zustand/middleware";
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

interface WellnessStore {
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

export const useWellnessStore = create<WellnessStore>()(
  persist(
    (set) => ({
      walkLogs: [],
      completedStretches: [],
      eyeCareTimerEnabled: true,
      eyeCareIntervalMins: 20,
      zenTheme: "sage",

      addWalkLog: (log) =>
        set((state) => ({
          walkLogs: [log, ...state.walkLogs],
        })),

      deleteWalkLog: (id) =>
        set((state) => ({
          walkLogs: state.walkLogs.filter((w) => w.id !== id),
        })),

      toggleStretch: (id) =>
        set((state) => {
          const exists = state.completedStretches.includes(id);
          return {
            completedStretches: exists
              ? state.completedStretches.filter((s) => s !== id)
              : [...state.completedStretches, id],
          };
        }),

      resetStretches: () => set({ completedStretches: [] }),

      setEyeCareTimerEnabled: (enabled) => set({ eyeCareTimerEnabled: enabled }),

      setZenTheme: (theme) => set({ zenTheme: theme }),
    }),
    {
      name: "trader-wellness-store",
    }
  )
);
