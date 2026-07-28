import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BreathPattern, WalkLog, PostureStretchItem } from "./types";

export const BREATH_PATTERNS: BreathPattern[] = [
  {
    id: "box-breathing",
    name: "Box Breathing (4-4-4-4)",
    description: "Kỹ thuật thở Hải quân SEAL giúp cân bằng hệ thần kinh và làm chủ cảm xúc tức thì.",
    inhaleSec: 4,
    holdInSec: 4,
    exhaleSec: 4,
    holdOutSec: 4,
    totalCycles: 5,
    category: "calm",
  },
  {
    id: "panic-reset",
    name: "Trading Cool-Down (Cắt cơn FOMO / Thua lỗ)",
    description: "Bài thở khẩn cấp 3 phút xoa dịu tim đập nhanh và giận dữ sau cú dính Stop-loss.",
    inhaleSec: 4,
    holdInSec: 2,
    exhaleSec: 6,
    holdOutSec: 2,
    totalCycles: 8,
    category: "panic-reset",
  },
  {
    id: "deep-focus",
    name: "Deep Focus Reset (4-6)",
    description: "Tăng lượng Oxy lên não giúp tỉnh táo và tập trung trước khi vào phiên giao dịch chính.",
    inhaleSec: 4,
    holdInSec: 0,
    exhaleSec: 6,
    holdOutSec: 0,
    totalCycles: 6,
    category: "focus",
  },
];

export const POSTURE_STRETCHES: PostureStretchItem[] = [
  { id: "p1", title: "Thẳng lưng & Thả lỏng vai", description: "Hạ hai vai xuống xa tai, cuộn vai ra sau và hít sâu.", durationSec: 20, completed: false },
  { id: "p2", title: "Xoay cằm & Kéo dãn cơ cổ", description: "Xoay cằm nhẹ nhàng sang hai bên, giữ mỗi bên 10 giây.", durationSec: 20, completed: false },
  { id: "p3", title: "Thả lỏng hàm & Nhắm mắt 20s", description: "Mở nhẹ khuôn miệng thả lỏng cơ hàm, nhắm mắt và nhìn vào khoảng không tối.", durationSec: 20, completed: false },
  { id: "p4", title: "Xoay cổ tay & Ngón tay", description: "Đan các ngón tay và xoay tròn hai cổ tay theo chiều kim đồng hồ.", durationSec: 20, completed: false },
];

interface WellnessStore {
  walkLogs: WalkLog[];
  completedStretches: string[];
  eyeCareTimerEnabled: boolean;
  eyeCareIntervalMins: number;

  // Actions
  addWalkLog: (log: WalkLog) => void;
  deleteWalkLog: (id: string) => void;
  toggleStretch: (id: string) => void;
  resetStretches: () => void;
  setEyeCareTimerEnabled: (enabled: boolean) => void;
}

export const useWellnessStore = create<WellnessStore>()(
  persist(
    (set) => ({
      walkLogs: [],
      completedStretches: [],
      eyeCareTimerEnabled: true,
      eyeCareIntervalMins: 20,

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
    }),
    {
      name: "trader-wellness-store",
    }
  )
);
