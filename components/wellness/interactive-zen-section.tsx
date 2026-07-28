"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2Icon, VolumeXIcon, SparklesIcon, MusicIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type SoundTrack = {
  id: string;
  name: string;
  emoji: string;
  type: "rain" | "waves" | "forest" | "fire" | "cafe";
};

const SOUND_TRACKS: SoundTrack[] = [
  { id: "rain", name: "Mưa rơi mái hiên", emoji: "🌧️", type: "rain" },
  { id: "waves", name: "Sóng biển rì rào", emoji: "🌊", type: "waves" },
  { id: "forest", name: "Rừng cây & Chim hót", emoji: "🌲", type: "forest" },
  { id: "fire", name: "Bếp lửa bập bùng", emoji: "🔥", type: "fire" },
  { id: "cafe", name: "Quán Cafe yên tĩnh", emoji: "☕", type: "cafe" },
];

export function InteractiveZenSection() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.5);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscillatorNodeRef = useRef<OscillatorNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  // Web Audio Synthesizer Loop for Relaxation Tones / White Noise
  const toggleSoundTrack = (trackId: string) => {
    if (playingTrackId === trackId) {
      // Stop sound
      if (gainNodeRef.current) {
        gainNodeRef.current.gain.setValueAtTime(0, audioCtxRef.current?.currentTime || 0);
      }
      setPlayingTrackId(null);
    } else {
      // Start Synthesizer Ambient Noise
      try {
        if (!audioCtxRef.current) {
          audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          ctx.resume();
        }

        // Buffer Noise Generator
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          output[i] = Math.random() * 2 - 1; // White noise
        }

        const whiteNoise = ctx.createBufferSource();
        whiteNoise.buffer = buffer;
        whiteNoise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = trackId === "rain" ? "lowpass" : trackId === "waves" ? "bandpass" : "highpass";
        filter.frequency.setValueAtTime(trackId === "rain" ? 800 : 400, ctx.currentTime);

        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(volume * 0.15, ctx.currentTime);

        whiteNoise.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(ctx.destination);

        whiteNoise.start();
        gainNodeRef.current = gainNode;
        setPlayingTrackId(trackId);
      } catch (err) {
        console.error("Audio synth error:", err);
      }
    }
  };

  // Kinetic Particle Physics Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = canvas.parentElement?.clientWidth || 600);
    let height = (canvas.height = 320);

    const particles: { x: number; y: number; vx: number; vy: number; radius: number; color: string }[] = [];
    const colors = ["#10b981", "#14b8a6", "#06b6d4", "#3b82f6", "#8b5cf6"];

    for (let i = 0; i < 60; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 1.5,
        vy: (Math.random() - 0.5) * 1.5,
        radius: Math.random() * 3 + 2,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    let mouseX = width / 2;
    let mouseY = height / 2;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
    };

    canvas.addEventListener("mousemove", handleMouseMove);

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Draw connections
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 100) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(16, 185, 129, ${1 - dist / 100})`;
            ctx.lineWidth = 0.6;
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }

      // Update & Draw particles
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        // Mouse attraction physics
        const mdx = mouseX - p.x;
        const mdy = mouseY - p.y;
        const mdist = Math.sqrt(mdx * mdx + mdy * mdy);
        if (mdist < 120) {
          p.x += (mdx / mdist) * 0.8;
          p.y += (mdy / mdist) * 0.8;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      canvas.removeEventListener("mousemove", handleMouseMove);
    };
  }, []);

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full">
      {/* Ambient Sound Synthesizer */}
      <Card className="glass-surface p-6 border border-border/60 rounded-3xl flex flex-col gap-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MusicIcon className="size-5 text-emerald-500" />
            <h3 className="text-base font-bold text-foreground">Bộ Phát Âm Thanh Thiên Nhiên (Ambient Sound)</h3>
          </div>
          {playingTrackId && (
            <Badge variant="outline" className="text-xs text-emerald-500 border-emerald-500/30 animate-pulse">
              Đang phát âm thanh thư giãn
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {SOUND_TRACKS.map((track) => {
            const active = playingTrackId === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => toggleSoundTrack(track.id)}
                className={cn(
                  "flex flex-col items-center justify-center p-3 rounded-2xl border transition-all cursor-pointer gap-1.5 text-center",
                  active
                    ? "border-emerald-500 bg-emerald-500/15 shadow-md ring-1 ring-emerald-500/40 text-foreground"
                    : "border-border/60 bg-card/40 hover:bg-card/60 text-muted-foreground"
                )}
              >
                <span className="text-2xl">{track.emoji}</span>
                <span className="text-xs font-semibold">{track.name}</span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Interactive Kinetic Particle Canvas */}
      <Card className="glass-surface p-6 border border-border/60 rounded-3xl flex flex-col gap-4 shadow-xl relative overflow-hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SparklesIcon className="size-5 text-teal-400" />
            <h3 className="text-base font-bold text-foreground">Interactive Zen Canvas (Di chuột để tương tác)</h3>
          </div>
          <span className="text-xs text-muted-foreground">Giải xả căng thẳng tức thì với vật lý hạt</span>
        </div>

        <div className="w-full h-80 rounded-2xl bg-slate-100/90 dark:bg-black/40 border border-emerald-500/20 overflow-hidden relative shadow-inner">
          <canvas ref={canvasRef} className="w-full h-full cursor-crosshair" />
        </div>
      </Card>
    </div>
  );
}
