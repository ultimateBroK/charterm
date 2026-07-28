export type ExerciseCategory = "chest" | "back" | "legs" | "shoulders" | "arms" | "core" | "stretch" | "cardio";

export type Exercise = {
  id: string;
  name: string;
  category: ExerciseCategory;
  targetMuscles: string[];
  equipment: string;
  sets: number;
  reps: number | string;
  weightKg?: number;
  restSeconds: number;
  notes?: string;
  tips?: string;
};

export type WorkoutRoutine = {
  id: string;
  title: string;
  description: string;
  category: "push" | "pull" | "legs" | "fullbody" | "desk-stretch" | "ai-custom";
  durationMinutes: number;
  difficulty: "beginner" | "intermediate" | "advanced";
  exercises: Exercise[];
  createdAt?: string;
  isAiGenerated?: boolean;
};

export type LoggedSet = {
  setNumber: number;
  reps: number;
  weightKg: number;
  completed: boolean;
};

export type LoggedExercise = {
  exerciseId: string;
  exerciseName: string;
  sets: LoggedSet[];
};

export type WorkoutLog = {
  id: string;
  routineId: string;
  routineTitle: string;
  completedAt: string; // ISO string
  durationMinutes: number;
  totalVolumeKg: number;
  exercises: LoggedExercise[];
  notes?: string;
  feelingRating?: number; // 1-5
};

export type QuestionOption = {
  id: string;
  label: string;
  description?: string;
  iconName?: string;
};

export type QuestionStep = {
  id: string;
  title: string;
  subtitle: string;
  type: "single" | "multiple" | "text";
  options?: QuestionOption[];
  placeholder?: string;
};

export type AiGeneratorAnswers = {
  goal?: string;
  experience?: string;
  equipment?: string[];
  focusMuscles?: string[];
  durationMinutes?: number;
  customPrompt?: string;
};
