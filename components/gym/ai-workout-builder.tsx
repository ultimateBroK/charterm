"use client";

import { useState } from "react";
import { SparklesIcon, Wand2Icon } from "lucide-react";
import { QuestionFlow, type QuestionFlowAnswers } from "@/components/tool-ui/question-flow/question-flow";
import type { QuestionStep, WorkoutRoutine, Exercise } from "@/lib/gym/types";
import { useGymStore } from "@/lib/gym/store";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const AI_QUESTION_STEPS: QuestionStep[] = [
  {
    id: "goal",
    title: "Mục tiêu chính của bạn là gì?",
    subtitle: "Chúng tôi sẽ điều chỉnh khối lượng và cường độ bài tập tương ứng.",
    type: "single",
    options: [
      { id: "hypertrophy", label: "🏋️ Tăng cơ bắp (Hypertrophy)", description: "Tập trung xây dựng cơ bắp săn chắc và vóc dáng khỏe khoắn." },
      { id: "desk-relief", label: "🧘‍♂️ Giảm mỏi vai cổ gáy & Lưng Trader", description: "Tập trung giải xả căng thẳng cột sống, vai và cổ do ngồi làm việc lâu." },
      { id: "strength", label: "⚡ Tăng sức mạnh (Strength)", description: "Tập trung nâng tạ nặng với rep thấp để tối ưu sức mạnh tối đa." },
      { id: "fat-loss", label: "🔥 Giảm mỡ & Đốt Calories (Endurance)", description: "Cường độ cao, nghỉ ngắn giúp đốt calo hiệu quả." },
    ],
  },
  {
    id: "experience",
    title: "Trình độ tập luyện hiện tại?",
    subtitle: "Giúp AI chọn mức tạ và kỹ thuật phù hợp an toàn.",
    type: "single",
    options: [
      { id: "beginner", label: "🌱 Mới bắt đầu (< 6 tháng)", description: "Ưu tiên các bài tập cơ bản, kỹ thuật chuẩn và an toàn." },
      { id: "intermediate", label: "💪 Trung cấp (6 tháng - 2 năm)", description: "Sẵn sàng cho các bài tập kết hợp compound phức tạp." },
      { id: "advanced", label: "🏆 Nâng cao (> 2 năm)", description: "Cường độ cao, kỹ thuật chuyên sâu và khối lượng nặng." },
    ],
  },
  {
    id: "equipment",
    title: "Thiết bị bạn có thể sử dụng?",
    subtitle: "Có thể chọn nhiều phương án.",
    type: "multiple",
    options: [
      { id: "full-gym", label: "🏋️‍♂️ Phòng Gym thương mại", description: "Đầy đủ xà, tạ đòn, tạ đơn, máy kéo cáp." },
      { id: "dumbbells", label: "🪜 Tạ đơn (Dumbbells)", description: "Tập tại nhà hoặc văn phòng với bộ tạ đơn." },
      { id: "bodyweight", label: "🤸 Trọng lượng cơ thể (Bodyweight)", description: "Không cần thiết bị, tập mọi lúc mọi nơi." },
      { id: "bands", label: "🎗️ Dây kháng lực (Resistance Bands)", description: "Gọn nhẹ, tiện lợi mang đi du lịch." },
    ],
  },
  {
    id: "focus",
    title: "Vùng cơ mong muốn tập trung?",
    subtitle: "Chọn vùng cơ bạn muốn ưu tiên hôm nay.",
    type: "single",
    options: [
      { id: "fullbody", label: "🌐 Toàn thân (Full Body)", description: "Cân bằng tất cả các nhóm cơ chính." },
      { id: "upper", label: "💪 Thân trên (Upper Body)", description: "Ngực, Lưng, Vai, Tay." },
      { id: "lower", label: "🦵 Thân dưới (Lower Body)", description: "Đùi, Mông, Bắp chân." },
      { id: "back-core", label: "🛡️ Lưng & Cơ lõi (Back & Core)", description: "Tăng cường sức mạnh vùng thắt lưng và cơ bụng." },
    ],
  },
  {
    id: "duration",
    title: "Thời lượng tập luyện bạn dành ra?",
    subtitle: "Lịch tập sẽ được tối ưu đúng số phút bạn chọn.",
    type: "single",
    options: [
      { id: "15", label: "⚡ 15 Phút (Micro Workout)", description: "Nhanh gọn, đốt năng lượng giữa giờ nghỉ." },
      { id: "30", label: "⏱️ 30 Phút (Quick Reset)", description: "Tối ưu nhất cho Trader bận rộn." },
      { id: "45", label: "💪 45 Phút (Standard Session)", description: "Tập luyện bài bản chuẩn thể hình." },
      { id: "60", label: "🔥 60 Phút (Full Intensity)", description: "Tập luyện chuyên sâu đầy đủ các nhóm cơ." },
    ],
  },
  {
    id: "customPrompt",
    title: "Yêu cầu hoặc ghi chú riêng (Tùy chọn)?",
    subtitle: "Ví dụ: 'Tránh bài gây đau khớp gối', 'Tập trung cơ tay trước', v.v.",
    type: "text",
    placeholder: "Nhập ghi chú riêng của bạn tại đây...",
  },
];

type AiWorkoutBuilderProps = {
  onSuccess: (routine: WorkoutRoutine) => void;
};

export function AiWorkoutBuilder({ onSuccess }: AiWorkoutBuilderProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const { addRoutine } = useGymStore();

  const handleGenerate = async (answers: QuestionFlowAnswers) => {
    setIsGenerating(true);
    toast.info("AI đang phân tích và thiết kế lịch tập tối ưu cho bạn...");

    // Simulate AI generation logic (with smart template engine)
    setTimeout(() => {
      const goal = (answers.goal as string) || "hypertrophy";
      const focus = (answers.focus as string) || "fullbody";
      const durationMins = parseInt((answers.duration as string) || "30", 10);
      const customPrompt = (answers.customPrompt as string) || "";

      const generatedExercises: Exercise[] = [];

      if (goal === "desk-relief") {
        generatedExercises.push(
          { id: `ai-ex-1-${Date.now()}`, name: "Seated Thoracic Spine Twist", category: "stretch", targetMuscles: ["Spine", "Back"], equipment: "Chair", sets: 3, reps: "45s", restSeconds: 30, tips: "Xoay cột sống ngực nhẹ nhàng giữ lưng thẳng." },
          { id: `ai-ex-2-${Date.now()}`, name: "Band / Towel Face Pull", category: "shoulders", targetMuscles: ["Rear Delts", "Upper Back"], equipment: "Band", sets: 3, reps: 15, weightKg: 10, restSeconds: 45, tips: "Ép chặt bả vai ra sau xua tan mỏi vai." },
          { id: `ai-ex-3-${Date.now()}`, name: "Plank Hold", category: "core", targetMuscles: ["Abs", "Lower Back"], equipment: "Bodyweight", sets: 3, reps: "45s", restSeconds: 45, tips: "Gồng chắc cơ bụng, giữ thẳng từ đầu đến gót chân." },
          { id: `ai-ex-4-${Date.now()}`, name: "Glute Bridge", category: "legs", targetMuscles: ["Glutes", "Hamstrings"], equipment: "Bodyweight", sets: 3, reps: 15, restSeconds: 45, tips: "Siết mông ở đỉnh dâng lên để giải xả lưng dưới." }
        );
      } else if (focus === "upper") {
        generatedExercises.push(
          { id: `ai-ex-1-${Date.now()}`, name: "Dumbbell Bench Press", category: "chest", targetMuscles: ["Chest"], equipment: "Dumbbells", sets: 4, reps: 10, weightKg: 18, restSeconds: 75, tips: "Hạ tạ chậm 2 giây, đẩy lên dứt khoát." },
          { id: `ai-ex-2-${Date.now()}`, name: "Single Arm Dumbbell Row", category: "back", targetMuscles: ["Lats"], equipment: "Dumbbells", sets: 4, reps: 10, weightKg: 16, restSeconds: 60, tips: "Kéo tạ sát hông, gồng chặt xô." },
          { id: `ai-ex-3-${Date.now()}`, name: "Arnold Dumbbell Press", category: "shoulders", targetMuscles: ["Shoulders"], equipment: "Dumbbells", sets: 3, reps: 12, weightKg: 12, restSeconds: 60, tips: "Xoay lòng bàn tay mượt mà khi đẩy." },
          { id: `ai-ex-4-${Date.now()}`, name: "Hammer Curls & Dips Superset", category: "arms", targetMuscles: ["Biceps", "Triceps"], equipment: "Dumbbells & Chair", sets: 3, reps: 12, weightKg: 10, restSeconds: 45, tips: "Tập liên hoàn hai bài nâng cao thể lực." }
        );
      } else {
        generatedExercises.push(
          { id: `ai-ex-1-${Date.now()}`, name: "Goblet Squats", category: "legs", targetMuscles: ["Quads", "Glutes"], equipment: "Dumbbell", sets: 4, reps: 10, weightKg: 16, restSeconds: 75, tips: "Giữ tạ trước ngực, hạ đùi song song mặt đất." },
          { id: `ai-ex-2-${Date.now()}`, name: "Push-ups / Incline Press", category: "chest", targetMuscles: ["Chest", "Core"], equipment: "Bodyweight", sets: 3, reps: 12, restSeconds: 60, tips: "Giữ người thẳng như tấm bảng." },
          { id: `ai-ex-3-${Date.now()}`, name: "Dumbbell Romanian Deadlift", category: "back", targetMuscles: ["Hamstrings", "Glutes", "Lower Back"], equipment: "Dumbbells", sets: 4, reps: 10, weightKg: 18, restSeconds: 75, tips: "Đẩy hông ra sau, giữ lưng luôn thẳng." },
          { id: `ai-ex-4-${Date.now()}`, name: "Overhead Shoulder Press", category: "shoulders", targetMuscles: ["Shoulders"], equipment: "Dumbbells", sets: 3, reps: 10, weightKg: 12, restSeconds: 60, tips: "Đẩy tạ qua đầu thẳng hàng với vai." }
        );
      }

      const newRoutine: WorkoutRoutine = {
        id: `ai-routine-${Date.now()}`,
        title: `AI Workout: ${goal === "desk-relief" ? "Trader Desk Reset" : "Custom AI Plan"} (${durationMins}m)`,
        description: customPrompt
          ? `Lịch tập tạo bởi AI theo ghi chú: "${customPrompt}"`
          : `Lịch tập được thiết kế riêng tối ưu cho mục tiêu ${goal} trong ${durationMins} phút.`,
        category: "ai-custom",
        durationMinutes: durationMins,
        difficulty: (answers.experience as any) || "intermediate",
        exercises: generatedExercises,
        createdAt: new Date().toISOString(),
        isAiGenerated: true,
      };

      addRoutine(newRoutine);
      setIsGenerating(false);
      toast.success("Đã khởi tạo lịch tập AI thành công!");
      onSuccess(newRoutine);
    }, 1200);
  };

  return (
    <div className="flex flex-col gap-6 py-4">
      <div className="text-center max-w-xl mx-auto flex flex-col items-center gap-2">
        <div className="size-12 rounded-2xl bg-gradient-to-tr from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shadow-inner">
          <Wand2Icon className="size-6 animate-pulse" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-foreground">
          AI Gym Workout Builder
        </h2>
        <p className="text-sm text-muted-foreground">
          Trả lời 5 câu hỏi nhanh để AI thiết kế lịch tập tối ưu nhất cho bạn và tình trạng cơ thể hôm nay.
        </p>
      </div>

      <QuestionFlow
        steps={AI_QUESTION_STEPS}
        onComplete={handleGenerate}
        isGenerating={isGenerating}
      />
    </div>
  );
}
