import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { WorkoutRoutine, WorkoutLog, LoggedExercise, LoggedSet } from "./types";

export const PRESET_ROUTINES: WorkoutRoutine[] = [
  {
    id: "preset-push",
    title: "Push Power (Ngực - Vai - Tay sau)",
    description: "Tập trung xây dựng sức mạnh hàng trên, đẩy ngực và vai cho vóc dáng vững chãi.",
    category: "push",
    durationMinutes: 45,
    difficulty: "intermediate",
    exercises: [
      { id: "e1", name: "Barbell Bench Press", category: "chest", targetMuscles: ["Chest", "Triceps"], equipment: "Barbell & Bench", sets: 4, reps: 8, weightKg: 60, restSeconds: 90, tips: "Hạ tạ có kiểm soát, giữ góc khuỷu tay khoảng 45-60 độ." },
      { id: "e2", name: "Incline Dumbbell Press", category: "chest", targetMuscles: ["Upper Chest"], equipment: "Dumbbells", sets: 3, reps: 10, weightKg: 20, restSeconds: 75, tips: "Góc ghế 30 độ để tập trung tối đa ngực trên." },
      { id: "e3", name: "Overhead Shoulder Press", category: "shoulders", targetMuscles: ["Front Delts", "Triceps"], equipment: "Dumbbells", sets: 3, reps: 10, weightKg: 16, restSeconds: 60, tips: "Gồng chắc bụng core, đẩy tạ thẳng qua đầu." },
      { id: "e4", name: "Lateral Raises", category: "shoulders", targetMuscles: ["Side Delts"], equipment: "Dumbbells", sets: 4, reps: 12, weightKg: 8, restSeconds: 45, tips: "Nâng tạ nhẹ nhàng sang hai bên, không dùng đà." },
      { id: "e5", name: "Triceps Rope Pushdown", category: "arms", targetMuscles: ["Triceps"], equipment: "Cable", sets: 3, reps: 12, weightKg: 25, restSeconds: 60, tips: "Cố định khuỷu tay sát sườn, duỗi thẳng tay ở điểm thấp nhất." },
    ],
  },
  {
    id: "preset-pull",
    title: "Pull Strength (Lưng - Xô - Tay trước)",
    description: "Tập trung kéo lưng xô giúp cải thiện tư thế ngồi làm việc và cơ tay trước săn chắc.",
    category: "pull",
    durationMinutes: 45,
    difficulty: "intermediate",
    exercises: [
      { id: "e6", name: "Lat Pulldown / Pull-ups", category: "back", targetMuscles: ["Lats", "Upper Back"], equipment: "Cable / Bar", sets: 4, reps: 10, weightKg: 50, restSeconds: 90, tips: "Kéo thanh xà về phía ngực trên, siết chặt cơ xô." },
      { id: "e7", name: "Bent-Over Barbell Row", category: "back", targetMuscles: ["Rhomboids", "Lats"], equipment: "Barbell", sets: 4, reps: 8, weightKg: 50, restSeconds: 90, tips: "Cúi người góc 45 độ, lưng thẳng tuyệt đối." },
      { id: "e8", name: "Face Pulls", category: "shoulders", targetMuscles: ["Rear Delts", "Rotator Cuff"], equipment: "Cable & Rope", sets: 3, reps: 15, weightKg: 15, restSeconds: 45, tips: "Kéo dây về phía trán, xoay vai ra sau - Rất tốt cho Trader!" },
      { id: "e9", name: "Barbell Bicep Curls", category: "arms", targetMuscles: ["Biceps"], equipment: "Barbell", sets: 3, reps: 10, weightKg: 20, restSeconds: 60, tips: "Giữ thân người cố định, không đung đưa lưng." },
    ],
  },
  {
    id: "preset-desk-stretch",
    title: "Trader 5-Min Desk Stretch (Giãn cơ tại bàn)",
    description: "Bài tập 5 phút xua tan mỏi vai cổ gáy, thắt lưng và cổ tay ngay tại ghế trading.",
    category: "desk-stretch",
    durationMinutes: 5,
    difficulty: "beginner",
    exercises: [
      { id: "e10", name: "Seated Neck Roll & Release", category: "stretch", targetMuscles: ["Neck", "Traps"], equipment: "Chair", sets: 2, reps: "30s", restSeconds: 15, tips: "Xoay nhẹ đầu theo vòng tròn, nghiêng sang trái/phải thở đều." },
      { id: "e11", name: "Seated Cat-Cow Stretch", category: "stretch", targetMuscles: ["Spine", "Lower Back"], equipment: "Chair", sets: 2, reps: "45s", restSeconds: 15, tips: "Đặt tay lên đầu gối, uốn cong và duỗi thẳng lưng theo nhịp thở." },
      { id: "e12", name: "Chest Opener & Shoulder Squeeze", category: "stretch", targetMuscles: ["Chest", "Posture"], equipment: "Bodyweight", sets: 2, reps: "30s", restSeconds: 15, tips: "Đan tay sau lưng, đẩy ngực ra trước và ép chặt 2 bả vai." },
      { id: "e13", name: "Forearm & Wrist Extension", category: "stretch", targetMuscles: ["Wrists", "Forearms"], equipment: "Bodyweight", sets: 2, reps: "30s", restSeconds: 15, tips: "Duỗi tay ra trước, dùng tay còn lại kéo nhẹ các ngón tay về phía người." },
    ],
  },
];

interface ActiveSessionState {
  routine: WorkoutRoutine | null;
  exerciseIndex: number;
  currentSetIndex: number;
  loggedExercises: LoggedExercise[];
  startTime: number | null;
  restTimerSeconds: number;
  isResting: boolean;
}

interface GymStore {
  routines: WorkoutRoutine[];
  logs: WorkoutLog[];
  activeSession: ActiveSessionState | null;

  // Actions
  addRoutine: (routine: WorkoutRoutine) => void;
  deleteRoutine: (id: string) => void;
  startSession: (routine: WorkoutRoutine) => void;
  updateSetLog: (exerciseIndex: number, setIndex: number, weightKg: number, reps: number, completed: boolean) => void;
  completeSet: (exerciseIndex: number, setIndex: number) => void;
  nextExercise: () => void;
  prevExercise: () => void;
  finishSession: (notes?: string, feelingRating?: number) => WorkoutLog | null;
  cancelSession: () => void;
  startRestTimer: (seconds: number) => void;
  tickRestTimer: () => void;
  skipRestTimer: () => void;
}

export const useGymStore = create<GymStore>()(
  persist(
    (set, get) => ({
      routines: PRESET_ROUTINES,
      logs: [],
      activeSession: null,

      addRoutine: (routine) =>
        set((state) => ({
          routines: [routine, ...state.routines],
        })),

      deleteRoutine: (id) =>
        set((state) => ({
          routines: state.routines.filter((r) => r.id !== id),
        })),

      startSession: (routine) => {
        const initialLogged: LoggedExercise[] = routine.exercises.map((ex) => ({
          exerciseId: ex.id,
          exerciseName: ex.name,
          sets: Array.from({ length: ex.sets }, (_, i) => ({
            setNumber: i + 1,
            reps: typeof ex.reps === "number" ? ex.reps : 10,
            weightKg: ex.weightKg || 0,
            completed: false,
          })),
        }));

        set({
          activeSession: {
            routine,
            exerciseIndex: 0,
            currentSetIndex: 0,
            loggedExercises: initialLogged,
            startTime: Date.now(),
            restTimerSeconds: 0,
            isResting: false,
          },
        });
      },

      updateSetLog: (exerciseIndex, setIndex, weightKg, reps, completed) => {
        set((state) => {
          if (!state.activeSession) return state;
          const updated = [...state.activeSession.loggedExercises];
          if (updated[exerciseIndex] && updated[exerciseIndex].sets[setIndex]) {
            updated[exerciseIndex].sets[setIndex] = {
              setNumber: setIndex + 1,
              weightKg,
              reps,
              completed,
            };
          }
          return {
            activeSession: {
              ...state.activeSession,
              loggedExercises: updated,
            },
          };
        });
      },

      completeSet: (exerciseIndex, setIndex) => {
        const session = get().activeSession;
        if (!session || !session.routine) return;

        const currentEx = session.routine.exercises[exerciseIndex];
        const restTime = currentEx ? currentEx.restSeconds : 60;

        set((state) => {
          if (!state.activeSession) return state;
          const updated = [...state.activeSession.loggedExercises];
          if (updated[exerciseIndex] && updated[exerciseIndex].sets[setIndex]) {
            updated[exerciseIndex].sets[setIndex].completed = true;
          }
          return {
            activeSession: {
              ...state.activeSession,
              loggedExercises: updated,
              restTimerSeconds: restTime,
              isResting: true,
            },
          };
        });
      },

      nextExercise: () =>
        set((state) => {
          if (!state.activeSession || !state.activeSession.routine) return state;
          const maxIdx = state.activeSession.routine.exercises.length - 1;
          const nextIdx = Math.min(state.activeSession.exerciseIndex + 1, maxIdx);
          return {
            activeSession: {
              ...state.activeSession,
              exerciseIndex: nextIdx,
              currentSetIndex: 0,
              isResting: false,
              restTimerSeconds: 0,
            },
          };
        }),

      prevExercise: () =>
        set((state) => {
          if (!state.activeSession) return state;
          const prevIdx = Math.max(state.activeSession.exerciseIndex - 1, 0);
          return {
            activeSession: {
              ...state.activeSession,
              exerciseIndex: prevIdx,
              currentSetIndex: 0,
              isResting: false,
              restTimerSeconds: 0,
            },
          };
        }),

      finishSession: (notes, feelingRating = 5) => {
        const session = get().activeSession;
        if (!session || !session.routine || !session.startTime) return null;

        const durationMinutes = Math.max(1, Math.round((Date.now() - session.startTime) / 60000));
        let totalVolumeKg = 0;

        session.loggedExercises.forEach((ex) => {
          ex.sets.forEach((s) => {
            if (s.completed) {
              totalVolumeKg += s.weightKg * s.reps;
            }
          });
        });

        const newLog: WorkoutLog = {
          id: `log-${Date.now()}`,
          routineId: session.routine.id,
          routineTitle: session.routine.title,
          completedAt: new Date().toISOString(),
          durationMinutes,
          totalVolumeKg,
          exercises: session.loggedExercises,
          notes,
          feelingRating,
        };

        set((state) => ({
          logs: [newLog, ...state.logs],
          activeSession: null,
        }));

        return newLog;
      },

      cancelSession: () => set({ activeSession: null }),

      startRestTimer: (seconds) =>
        set((state) => {
          if (!state.activeSession) return state;
          return {
            activeSession: {
              ...state.activeSession,
              restTimerSeconds: seconds,
              isResting: true,
            },
          };
        }),

      tickRestTimer: () =>
        set((state) => {
          if (!state.activeSession || !state.activeSession.isResting) return state;
          const remaining = state.activeSession.restTimerSeconds - 1;
          if (remaining <= 0) {
            return {
              activeSession: {
                ...state.activeSession,
                restTimerSeconds: 0,
                isResting: false,
              },
            };
          }
          return {
            activeSession: {
              ...state.activeSession,
              restTimerSeconds: remaining,
            },
          };
        }),

      skipRestTimer: () =>
        set((state) => {
          if (!state.activeSession) return state;
          return {
            activeSession: {
              ...state.activeSession,
              restTimerSeconds: 0,
              isResting: false,
            },
          };
        }),
    }),
    {
      name: "trader-gym-store",
    }
  )
);
