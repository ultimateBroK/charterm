export type ZenTheme = "sage" | "sunset" | "midnight";

export type BreathPattern = {
  id: string;
  name: string;
  description: string;
  inhaleSec: number;
  holdInSec: number;
  exhaleSec: number;
  holdOutSec: number;
  totalCycles: number;
  category: "calm" | "focus" | "panic-reset" | "energy";
};

export type WalkLog = {
  id: string;
  timestamp: string; // ISO
  durationMinutes: number;
  stepsCount?: number;
  outdoorNotes?: string;
  energyRating: number; // 1-5
};

export type AmbientSoundTrack = {
  id: string;
  name: string;
  iconName: string;
  audioUrl?: string; // HTML5 Audio synthesizer or loop
  volume: number;
  playing: boolean;
};

export type PostureStretchItem = {
  id: string;
  title: string;
  description: string;
  durationSec: number;
  completed: boolean;
};

