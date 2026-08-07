"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2Icon, VolumeXIcon, SparklesIcon, MusicIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type SoundTrack = {
  id: string;
  name: string;
  emoji: string;
  type: "rain" | "waves" | "forest" | "fire" | "cafe";
};

const SOUND_TRACKS: SoundTrack[] = [
  { id: "rain", name: "Mưa rơi", emoji: "🌧️", type: "rain" },
  { id: "waves", name: "Sóng biển", emoji: "🌊", type: "waves" },
  { id: "forest", name: "Rừng cây", emoji: "🌲", type: "forest" },
  { id: "fire", name: "Bếp lửa", emoji: "🔥", type: "fire" },
  { id: "cafe", name: "Quán cafe", emoji: "☕", type: "cafe" },
];

export function InteractiveZenSection() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [volume] = useState(0.5);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  // Web Audio Synthesizer
  const toggleSoundTrack = (trackId: string) => {
    if (playingTrackId === trackId) {
      if (gainNodeRef.current) {
        gainNodeRef.current.gain.setValueAtTime(0, audioCtxRef.current?.currentTime || 0);
      }
      setPlayingTrackId(null);
    } else {
      try {
        if (!audioCtxRef.current) {
          audioCtxRef.current = new (globalThis.AudioContext || (window as any).webkitAudioContext)();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") ctx.resume();

        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          output[i] = Math.random() * 2 - 1;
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

  // Kinetic Particle Canvas — fills container
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;

    const resize = () => {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const particles: { x: number; y: number; vx: number; vy: number; radius: number; color: string }[] = [];
    const colors = ["#10b981", "#14b8a6", "#06b6d4", "#3b82f6", "#8b5cf6", "#a78bfa"];

    for (let i = 0; i < 70; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 1.2,
        vy: (Math.random() - 0.5) * 1.2,
        radius: Math.random() * 2.5 + 1.5,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    let mouseX = canvas.width / 2;
    let mouseY = canvas.height / 2;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
    };

    canvas.addEventListener("mousemove", handleMouseMove);

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 110) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - dist / 110) * 0.5})`;
            ctx.lineWidth = 0.5;
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }

      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;

        const mdx = mouseX - p.x;
        const mdy = mouseY - p.y;
        const mdist = Math.sqrt(mdx * mdx + mdy * mdy);
        if (mdist < 130) {
          p.x += (mdx / mdist) * 0.9;
          p.y += (mdy / mdist) * 0.9;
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
      ro.disconnect();
    };
  }, []);

  return (
    <div className="flex flex-col h-full gap-2.5">
      {/* Sound Picker Row — compact pill bar */}
      <div className="glass-surface border border-border/40 rounded-xl px-3 py-2.5 flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <MusicIcon className="size-3.5 text-emerald-500" />
          <span className="text-xs font-bold text-foreground">Âm thanh</span>
          {playingTrackId && (
            <Badge variant="outline" className="text-[10px] text-emerald-500 border-emerald-500/30 animate-pulse ml-1">
              Đang phát
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none flex-1">
          {SOUND_TRACKS.map((track) => {
            const active = playingTrackId === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => toggleSoundTrack(track.id)}
                className={cn(
                  "flex items-center gap-1.5 shrink-0 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap",
                  active
                    ? "border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shadow-sm ring-1 ring-emerald-500/40"
                    : "border-border/40 bg-card/40 text-muted-foreground hover:text-foreground hover:bg-card/60"
                )}
              >
                <span className="text-sm leading-none">{track.emoji}</span>
                <span>{track.name}</span>
                {active ? (
                  <Volume2Icon className="size-3 text-emerald-500 animate-pulse" />
                ) : (
                  <VolumeXIcon className="size-3 opacity-30" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Zen Canvas — fills remaining height */}
      <div className="flex-1 min-h-0 glass-surface border border-border/40 rounded-2xl flex flex-col overflow-hidden">
        {/* Canvas Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-border/30 shrink-0">
          <div className="flex items-center gap-1.5">
            <SparklesIcon className="size-3.5 text-teal-400" />
            <span className="text-xs font-bold text-foreground">Interactive Zen Canvas</span>
          </div>
          <span className="text-[10px] text-muted-foreground">
            Di chuột để tương tác · Giải xả căng thẳng tức thì
          </span>
        </div>

        {/* Canvas fills remaining space */}
        <div
          ref={containerRef}
          className="flex-1 min-h-0 relative bg-slate-100/90 dark:bg-black/40 overflow-hidden"
        >
          <canvas ref={canvasRef} className="w-full h-full cursor-crosshair" />

          {/* Overlay hint */}
          {!playingTrackId && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 pointer-events-none">
              <span className="text-[10px] text-muted-foreground/50 font-medium">
                Chọn âm thanh phía trên để tăng trải nghiệm thiền định ✨
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
