"use client";

import { useEffect, useRef, useState } from "react";
import { SparklesIcon, Volume2Icon, VolumeXIcon, DiscIcon, WavesIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ambientAudioEngine } from "@/lib/wellness/ambient-audio";
import { cn } from "@/lib/utils";

type Petal = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  spin: number;
  color: string;
};

type Ripple = {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
};

const PALETTES = [
  ["#10b981", "#14b8a6", "#06b6d4", "#3b82f6", "#a78bfa"],
  ["#f59e0b", "#f97316", "#10b981", "#06b6d4", "#ec4899"],
  ["#6366f1", "#8b5cf6", "#ec4899", "#14b8a6", "#38bdf8"],
];

export function InteractiveZenSection() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [activeTrack, setActiveTrack] = useState<string | null>(null);
  const [bowlRinging, setBowlRinging] = useState(false);
  const [paletteIndex, setPaletteIndex] = useState(0);

  const ripplesRef = useRef<Ripple[]>([]);

  const handleToggleSound = (trackId: string) => {
    if (activeTrack === trackId) {
      ambientAudioEngine.stopCurrentSound();
      setActiveTrack(null);
    } else {
      ambientAudioEngine.playTrack(trackId);
      setActiveTrack(trackId);
    }
  };

  const handleStrikeBowl = () => {
    setBowlRinging(true);
    ambientAudioEngine.playTrack("singing-bowl");
    setActiveTrack("singing-bowl");

    // Add a big center ripple on canvas
    if (canvasRef.current) {
      const cx = canvasRef.current.width / 2;
      const cy = canvasRef.current.height / 2;
      ripplesRef.current.push({
        x: cx,
        y: cy,
        radius: 10,
        maxRadius: 220,
        alpha: 0.9,
        color: PALETTES[paletteIndex][0],
      });
    }

    setTimeout(() => {
      setBowlRinging(false);
    }, 2000);
  };

  // Kinetic Water Ripple & Floating Petals Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;

    const resize = () => {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Create floating petals
    const petals: Petal[] = [];
    const colors = PALETTES[paletteIndex];

    for (let i = 0; i < 35; i++) {
      petals.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        radius: 6 + Math.random() * 8,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.02,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    // Pointer Interaction (adds ripples)
    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (Math.random() > 0.3) {
        ripplesRef.current.push({
          x,
          y,
          radius: 5,
          maxRadius: 50 + Math.random() * 40,
          alpha: 0.6,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
    };

    canvas.addEventListener("pointermove", handlePointerMove);

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // 1. Render Ripples
      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const r = ripplesRef.current[i];
        r.radius += 1.5;
        r.alpha -= 0.012;

        if (r.alpha <= 0 || r.radius >= r.maxRadius) {
          ripplesRef.current.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, r.alpha);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      // 2. Render Floating Petals
      petals.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.angle += p.spin;

        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.radius, p.radius * 0.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.45;
        ctx.fill();
        ctx.restore();
      });

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
      canvas.removeEventListener("pointermove", handlePointerMove);
      ro.disconnect();
    };
  }, [paletteIndex]);

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Top Controls Bar */}
      <div className="shrink-0 rounded-full border border-emerald-500/15 glass-surface p-2.5 px-4 flex items-center justify-between gap-3 backdrop-blur-3xl">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-full bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-500 shrink-0">
            <SparklesIcon className="size-4 animate-spin-slow" />
          </div>
          <div className="flex flex-col">
            <h3 className="text-xs font-bold text-foreground">Vườn Zen & Mặt Nước Tương Tác</h3>
            <span className="text-[10px] text-muted-foreground">Rê chuột trên mặt nước để tạo gợn sóng bình yên</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={() => setPaletteIndex((prev) => (prev + 1) % PALETTES.length)}
            variant="outline"
            size="sm"
            className="rounded-full gap-1.5 text-[11px] font-semibold h-8 border-border/40 hover:bg-muted/50 cursor-pointer px-3.5"
          >
            <RefreshCwIcon className="size-3" />
            <span>Đổi Màu Sóng</span>
          </Button>
        </div>
      </div>

      {/* Main Interactive Workspace (Canvas + Singing Bowl Modal Overlay) */}
      <div ref={containerRef} className="flex-1 min-h-0 rounded-3xl sm:rounded-[2.25rem] border border-emerald-500/15 glass-surface relative overflow-hidden flex flex-col items-center justify-center shadow-xs backdrop-blur-3xl">
        {/* Kinetic Canvas */}
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full cursor-crosshair touch-none" />

        {/* Center Tibetan Singing Bowl Interactive Module */}
        <div className="relative z-10 flex flex-col items-center gap-4 p-6 bg-background/40 dark:bg-black/30 border border-border/30 backdrop-blur-2xl rounded-3xl max-w-sm text-center shadow-lg">
          <div className="relative">
            {/* Glowing Ring when bowl is struck */}
            <div
              className={cn(
                "absolute -inset-4 rounded-full blur-xl transition-all duration-700 pointer-events-none",
                bowlRinging
                  ? "bg-amber-400/40 dark:bg-amber-500/30 scale-125 opacity-100"
                  : "bg-transparent opacity-0 scale-90"
              )}
            />

            <button
              type="button"
              onClick={handleStrikeBowl}
              className={cn(
                "size-28 sm:size-32 rounded-full border-2 border-amber-500/40 bg-gradient-to-tr from-amber-500/20 via-orange-500/15 to-yellow-400/20 flex flex-col items-center justify-center text-amber-600 dark:text-amber-300 shadow-md transition-all duration-300 hover:scale-105 cursor-pointer touch-manipulation",
                bowlRinging && "scale-110 border-amber-400 shadow-[0_0_30px_rgba(245,158,11,0.5)]"
              )}
              title="Chạm để gõ thố xoay Tây Tạng"
            >
              <DiscIcon className={cn("size-10 sm:size-12 transition-transform duration-700", bowlRinging && "rotate-180 scale-110 text-amber-400")} />
              <span className="text-[10px] font-bold tracking-wider uppercase mt-1">
                Gõ Thố Xoay
              </span>
            </button>
          </div>

          <div className="flex flex-col gap-1">
            <h4 className="text-sm font-bold text-foreground">Thố Xoay Tĩnh Tâm (432Hz)</h4>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Chạm vào thố xoay để phát ra tần số âm thanh 432Hz giúp xoa dịu hệ thần kinh và làm dịu áp lực tức thì.
            </p>
          </div>

          {/* Quick Natural Soundscape Switchers */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2 border-t border-border/30 w-full">
            {[
              { id: "rain", label: "Mưa Rào", emoji: "🌧️" },
              { id: "waves", label: "Sóng Biển", emoji: "🌊" },
              { id: "bamboo", label: "Suối Tre", emoji: "🎋" },
              { id: "forest", label: "Gió Rừng", emoji: "🌲" },
            ].map((snd) => {
              const isPlaying = activeTrack === snd.id;
              return (
                <button
                  key={snd.id}
                  type="button"
                  onClick={() => handleToggleSound(snd.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition-all duration-200 cursor-pointer",
                    isPlaying
                      ? "bg-emerald-500 text-white border-emerald-400 shadow-xs"
                      : "bg-background/60 border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  )}
                >
                  <span>{snd.emoji}</span>
                  <span>{snd.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
