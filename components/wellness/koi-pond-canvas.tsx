"use client";

import { useEffect, useRef, useState, useCallback, useImperativeHandle, forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface KoiPondHandle {
  createMokugyoShockwave: () => void;
  dropFoodAtCenter: () => void;
  addKoi: () => void;
  resetPond: () => void;
}

export type PondTheme = "emerald" | "sunset" | "midnight";

interface KoiPondProps {
  theme?: PondTheme;
  interactiveMode?: "ripple" | "feed";
  onFoodConsumed?: (count: number) => void;
  className?: string;
}

/* ------------------------------------------------------------------ */
/* Koi Fish & Pond Types                                              */
/* ------------------------------------------------------------------ */

export type KoiPattern = "kohaku" | "sanke" | "showa" | "ogon" | "tancho" | "shiro";

interface KoiSegment {
  x: number;
  y: number;
}

interface KoiPatch {
  segIndex: number;
  offsetAngle: number;
  radiusX: number;
  radiusY: number;
  color: string;
}

interface Koi {
  id: number;
  pattern: KoiPattern;
  scale: number;
  speed: number;
  targetSpeed: number;
  maxSpeed: number;
  angle: number;
  targetAngle: number;
  turnSpeed: number;
  swimPhase: number;
  finPhase: number;
  segments: KoiSegment[];
  segmentDistances: number[];
  bodyWidths: number[];
  baseColor: string;
  patches: KoiPatch[];
  hasCrown?: boolean;
}

interface FoodPellet {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  sinkOffset: number;
}

interface WaterRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  speed: number;
  color: string;
  isShockwave?: boolean;
}

interface LilyPad {
  x: number;
  y: number;
  radius: number;
  rotation: number;
  notchAngle: number;
  hasFlower: boolean;
  flowerColor: string;
  driftPhase: number;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  spin: number;
  scale: number;
  color: string;
}

interface Pebble {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rotation: number;
  color: string;
  highlight: string;
}

/* ------------------------------------------------------------------ */
/* Theme Color Configurations                                         */
/* ------------------------------------------------------------------ */

const POND_THEMES: Record<
  PondTheme,
  {
    waterGrad: [string, string, string];
    waterSpecular: string;
    causticColor: string;
    rippleColor: string;
    leafBase: string;
    leafDark: string;
    petalColors: string[];
  }
> = {
  emerald: {
    waterGrad: ["#0a3d2e", "#04241b", "#01140e"],
    waterSpecular: "rgba(167, 243, 208, 0.08)",
    causticColor: "rgba(52, 211, 153, 0.12)",
    rippleColor: "rgba(167, 243, 208, 0.45)",
    leafBase: "#10b981",
    leafDark: "#047857",
    petalColors: ["#fbcfe8", "#f472b6", "#fda4af", "#ffffff"],
  },
  sunset: {
    waterGrad: ["#3b1807", "#230e04", "#0f0501"],
    waterSpecular: "rgba(253, 230, 138, 0.09)",
    causticColor: "rgba(245, 158, 11, 0.13)",
    rippleColor: "rgba(251, 191, 36, 0.45)",
    leafBase: "#15803d",
    leafDark: "#14532d",
    petalColors: ["#fed7aa", "#fdba74", "#fecdd3", "#fbbf24"],
  },
  midnight: {
    waterGrad: ["#0f1c3f", "#080f24", "#02040c"],
    waterSpecular: "rgba(199, 210, 254, 0.08)",
    causticColor: "rgba(99, 102, 241, 0.12)",
    rippleColor: "rgba(147, 197, 253, 0.45)",
    leafBase: "#065f46",
    leafDark: "#022c22",
    petalColors: ["#c4b5fd", "#a78bfa", "#ddd6fe", "#ffffff"],
  },
};

export const KoiPondCanvas = forwardRef<KoiPondHandle, KoiPondProps>(
  ({ theme = "emerald", interactiveMode = "feed", onFoodConsumed, className }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);

    // Stable references to props to prevent any canvas animation loop tearing/flicker
    const onFoodConsumedRef = useRef(onFoodConsumed);
    useEffect(() => {
      onFoodConsumedRef.current = onFoodConsumed;
    }, [onFoodConsumed]);

    const themeRef = useRef(theme);
    useEffect(() => {
      themeRef.current = theme;
    }, [theme]);

    const interactiveModeRef = useRef(interactiveMode);
    useEffect(() => {
      interactiveModeRef.current = interactiveMode;
    }, [interactiveMode]);

    const koiListRef = useRef<Koi[]>([]);
    const foodsRef = useRef<FoodPellet[]>([]);
    const ripplesRef = useRef<WaterRipple[]>([]);
    const lilyPadsRef = useRef<LilyPad[]>([]);
    const petalsRef = useRef<Petal[]>([]);
    const pebblesRef = useRef<Pebble[]>([]);
    const foodIdCounter = useRef(1);

    const [, setRerenderTrigger] = useState(0);

    /* ------------------------------------------------------------------ */
    /* Realistic Koi Generator with Spline Anatomy & Japanese Markings     */
    /* ------------------------------------------------------------------ */
    const createRealisticKoi = (w: number, h: number, pattern?: KoiPattern): Koi => {
      const patterns: KoiPattern[] = ["kohaku", "sanke", "showa", "ogon", "tancho", "shiro"];
      const pat = pattern || patterns[Math.floor(Math.random() * patterns.length)];

      const scale = 0.85 + Math.random() * 0.45; // Natural size variation
      const numSegments = 12;
      const segDist = 7.5 * scale;

      const startX = 80 + Math.random() * (Math.max(w, 400) - 160);
      const startY = 80 + Math.random() * (Math.max(h, 300) - 160);
      const angle = Math.random() * Math.PI * 2;

      const segments: KoiSegment[] = [];
      const segmentDistances: number[] = [];
      const bodyWidths: number[] = [];

      // Hydrodynamic streamline profile of a living Nishikigoi (torpedo shape)
      const widthProfile = [1.1, 1.35, 1.5, 1.48, 1.38, 1.22, 1.02, 0.82, 0.62, 0.42, 0.28, 0.16];

      for (let i = 0; i < numSegments; i++) {
        segments.push({
          x: startX - Math.cos(angle) * (i * segDist),
          y: startY - Math.sin(angle) * (i * segDist),
        });
        segmentDistances.push(segDist);
        bodyWidths.push((widthProfile[i] || 0.2) * 11 * scale);
      }

      // Base skin colors
      let baseColor = "#fcfaf7"; // Pearl white shiroji
      if (pat === "ogon") baseColor = "#f59e0b"; // Metallic gold
      if (pat === "showa") baseColor = "#1c1917"; // Black lacquer base

      // Authentic Japanese Hi (Red) & Sumi (Black) Patches
      const patches: KoiPatch[] = [];
      let hasCrown = false;

      if (pat === "kohaku" || pat === "sanke" || pat === "showa") {
        // Organic scarlet patches (Hi)
        const redColor = "#d92727";
        patches.push({
          segIndex: 1,
          offsetAngle: 0.1,
          radiusX: 13 * scale,
          radiusY: 8 * scale,
          color: redColor,
        });
        patches.push({
          segIndex: 4,
          offsetAngle: -0.15,
          radiusX: 15 * scale,
          radiusY: 9 * scale,
          color: redColor,
        });
        patches.push({
          segIndex: 7,
          offsetAngle: 0.1,
          radiusX: 10 * scale,
          radiusY: 6 * scale,
          color: redColor,
        });

        if (pat === "sanke") {
          // Jet black spots (Sumi)
          const blackColor = "#18181b";
          patches.push({
            segIndex: 3,
            offsetAngle: 0.5,
            radiusX: 7 * scale,
            radiusY: 5 * scale,
            color: blackColor,
          });
          patches.push({
            segIndex: 6,
            offsetAngle: -0.4,
            radiusX: 8 * scale,
            radiusY: 5 * scale,
            color: blackColor,
          });
        }
      } else if (pat === "tancho") {
        hasCrown = true; // Perfect crimson circular crest on head
      } else if (pat === "shiro") {
        // Shiro Utsuri (Black and white ink marble)
        const blackColor = "#18181b";
        patches.push({
          segIndex: 2,
          offsetAngle: 0.3,
          radiusX: 14 * scale,
          radiusY: 8 * scale,
          color: blackColor,
        });
        patches.push({
          segIndex: 6,
          offsetAngle: -0.3,
          radiusX: 12 * scale,
          radiusY: 7 * scale,
          color: blackColor,
        });
      }

      return {
        id: Math.random(),
        pattern: pat,
        scale,
        speed: 1.1 + Math.random() * 0.7,
        targetSpeed: 1.3,
        maxSpeed: 3.6 * scale,
        angle,
        targetAngle: angle,
        turnSpeed: 0.035 + Math.random() * 0.02,
        swimPhase: Math.random() * Math.PI * 2,
        finPhase: Math.random() * Math.PI * 2,
        segments,
        segmentDistances,
        bodyWidths,
        baseColor,
        patches,
        hasCrown,
      };
    };

    // Scenery Initialization
    const initScenery = (w: number, h: number) => {
      // 1. Natural River Pebbles on Pond Bed
      const pebbles: Pebble[] = [];
      const pebbleTones = [
        { color: "#1e293b", highlight: "#334155" },
        { color: "#292524", highlight: "#44403c" },
        { color: "#18181b", highlight: "#27272a" },
        { color: "#1e1e24", highlight: "#3f3f46" },
      ];

      for (let i = 0; i < 45; i++) {
        const tone = pebbleTones[Math.floor(Math.random() * pebbleTones.length)];
        pebbles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          rx: 10 + Math.random() * 22,
          ry: 7 + Math.random() * 15,
          rotation: Math.random() * Math.PI,
          color: tone.color,
          highlight: tone.highlight,
        });
      }
      pebblesRef.current = pebbles;

      // 2. Realistic Water Lily Pads with blooming Lotus flowers
      const lilyPads: LilyPad[] = [];
      const numPads = Math.max(3, Math.floor((w * h) / 130000));
      const lotusColors = ["#f472b6", "#fb7185", "#fbcfe8", "#ffffff"];

      for (let i = 0; i < numPads; i++) {
        lilyPads.push({
          x: 70 + Math.random() * (w - 140),
          y: 70 + Math.random() * (h - 140),
          radius: 36 + Math.random() * 28,
          rotation: Math.random() * Math.PI * 2,
          notchAngle: (Math.PI / 180) * (32 + Math.random() * 20),
          hasFlower: Math.random() > 0.4,
          flowerColor: lotusColors[Math.floor(Math.random() * lotusColors.length)],
          driftPhase: Math.random() * Math.PI * 2,
        });
      }
      lilyPadsRef.current = lilyPads;

      // 3. Drifting blossom petals
      const petals: Petal[] = [];
      const currentTheme = POND_THEMES[themeRef.current];
      for (let i = 0; i < 24; i++) {
        petals.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          rotation: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.012,
          scale: 0.75 + Math.random() * 0.5,
          color: currentTheme.petalColors[Math.floor(Math.random() * currentTheme.petalColors.length)],
        });
      }
      petalsRef.current = petals;
    };

    // Initialize school of koi
    const initSchool = (w: number, h: number, count: number = 7) => {
      const patterns: KoiPattern[] = ["kohaku", "sanke", "ogon", "tancho", "showa", "shiro", "kohaku"];
      const list: Koi[] = [];
      for (let i = 0; i < count; i++) {
        list.push(createRealisticKoi(w, h, patterns[i % patterns.length]));
      }
      koiListRef.current = list;
    };

    // Imperative methods for parent
    useImperativeHandle(
      ref,
      () => ({
        createMokugyoShockwave: () => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const cx = canvas.clientWidth / 2;
          const cy = canvas.clientHeight / 2;

          // Golden resonance wave radiating through water
          ripplesRef.current.push({
            x: cx,
            y: cy,
            radius: 8,
            maxRadius: Math.max(canvas.clientWidth, canvas.clientHeight) * 0.85,
            alpha: 0.95,
            speed: 4.2,
            color: "rgba(245, 158, 11, 0.85)",
            isShockwave: true,
          });

          // Echo secondary ring
          setTimeout(() => {
            if (!canvasRef.current) return;
            ripplesRef.current.push({
              x: cx,
              y: cy,
              radius: 4,
              maxRadius: Math.max(canvas.clientWidth, canvas.clientHeight) * 0.65,
              alpha: 0.7,
              speed: 3.5,
              color: "rgba(251, 191, 36, 0.75)",
              isShockwave: true,
            });
          }, 120);

          // All Koi gently startle and swim in harmony
          koiListRef.current.forEach((k) => {
            k.targetSpeed = k.maxSpeed * 0.9;
            const dx = k.segments[0].x - cx;
            const dy = k.segments[0].y - cy;
            k.targetAngle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.6;
          });
        },
        dropFoodAtCenter: () => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const cx = canvas.clientWidth / 2 + (Math.random() - 0.5) * 60;
          const cy = canvas.clientHeight / 2 + (Math.random() - 0.5) * 60;
          addFoodPellet(cx, cy);
        },
        addKoi: () => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const newKoi = createRealisticKoi(canvas.clientWidth, canvas.clientHeight);
          koiListRef.current.push(newKoi);
          setRerenderTrigger((prev) => prev + 1);
        },
        resetPond: () => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          initSchool(canvas.clientWidth, canvas.clientHeight, 7);
          foodsRef.current = [];
          ripplesRef.current = [];
          setRerenderTrigger((prev) => prev + 1);
        },
      }),
      []
    );

    // Drop food pellet
    const addFoodPellet = (x: number, y: number) => {
      const id = foodIdCounter.current++;
      foodsRef.current.push({
        id,
        x,
        y,
        radius: 4.2,
        life: 1.0,
        sinkOffset: 0,
      });

      // Small water splash ripple
      ripplesRef.current.push({
        x,
        y,
        radius: 3,
        maxRadius: 38,
        alpha: 0.8,
        speed: 1.8,
        color: "rgba(251, 191, 36, 0.75)",
      });
    };

    // User Touch & Mouse interaction
    const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (interactiveModeRef.current === "feed") {
        // Drop food pellets
        addFoodPellet(x, y);
        if (Math.random() > 0.4) {
          addFoodPellet(x + (Math.random() - 0.5) * 22, y + (Math.random() - 0.5) * 22);
        }
      } else {
        // Create natural water ripple
        ripplesRef.current.push({
          x,
          y,
          radius: 5,
          maxRadius: 110 + Math.random() * 50,
          alpha: 0.75,
          speed: 2.4,
          color: POND_THEMES[themeRef.current].rippleColor,
        });

        // Near Koi swim away gently
        koiListRef.current.forEach((k) => {
          const head = k.segments[0];
          const dist = Math.hypot(head.x - x, head.y - y);
          if (dist < 90) {
            k.targetSpeed = k.maxSpeed;
            k.targetAngle = Math.atan2(head.y - y, head.x - x);
          }
        });
      }
    };

    const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // Soft water wake trail
      if (Math.random() > 0.7) {
        ripplesRef.current.push({
          x,
          y,
          radius: 2,
          maxRadius: 32,
          alpha: 0.3,
          speed: 1.2,
          color: POND_THEMES[themeRef.current].rippleColor,
        });
      }
    };

    /* ------------------------------------------------------------------ */
    /* Master 60FPS Continuous Animation & Rendering Loop                */
    /* ------------------------------------------------------------------ */
    useEffect(() => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) return;
      let animId: number;
      let prevW = 0;
      let prevH = 0;

      const handleResize = () => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w === 0 || h === 0) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        if (koiListRef.current.length === 0) {
          initSchool(w, h, 7);
          initScenery(w, h);
        } else if (prevW > 0 && prevH > 0 && (prevW !== w || prevH !== h)) {
          const scaleX = w / prevW;
          const scaleY = h / prevH;

          // Redistribute lily pads proportionally across new viewport
          lilyPadsRef.current.forEach((pad) => {
            pad.x = Math.max(pad.radius + 15, Math.min(w - pad.radius - 15, pad.x * scaleX));
            pad.y = Math.max(pad.radius + 15, Math.min(h - pad.radius - 15, pad.y * scaleY));
          });

          // Redistribute pebbles
          pebblesRef.current.forEach((p) => {
            p.x = Math.max(10, Math.min(w - 10, p.x * scaleX));
            p.y = Math.max(10, Math.min(h - 10, p.y * scaleY));
          });

          // Keep fish swimming inside visible pond
          koiListRef.current.forEach((k) => {
            k.segments.forEach((seg) => {
              seg.x = Math.max(30, Math.min(w - 30, seg.x * scaleX));
              seg.y = Math.max(30, Math.min(h - 30, seg.y * scaleY));
            });
          });
        }

        prevW = w;
        prevH = h;
      };

      handleResize();
      const ro = new ResizeObserver(handleResize);
      ro.observe(container);

      let lastTime = performance.now();

      const render = (time: number) => {
        const elapsed = lastTime > 0 ? time - lastTime : 16.666;
        const dt = Math.max(0, Math.min(32, elapsed)) / 16.666;
        lastTime = time;

        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w === 0 || h === 0) {
          animId = requestAnimationFrame(render);
          return;
        }

        const currentTheme = POND_THEMES[themeRef.current];

        // 1. Draw Deep Tranquil Water Gradient (No flashing/clearing flicker)
        const waterGrad = ctx.createRadialGradient(
          w * 0.45,
          h * 0.4,
          20,
          w * 0.5,
          h * 0.5,
          Math.max(w, h) * 0.85
        );
        waterGrad.addColorStop(0, currentTheme.waterGrad[0]);
        waterGrad.addColorStop(0.55, currentTheme.waterGrad[1]);
        waterGrad.addColorStop(1, currentTheme.waterGrad[2]);
        ctx.fillStyle = waterGrad;
        ctx.fillRect(0, 0, w, h);

        // 2. Draw Submerged River Pebbles with 3D spherical shading
        pebblesRef.current.forEach((p) => {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);

          // Deep shadow under pebble
          ctx.beginPath();
          ctx.ellipse(2, 3, p.rx, p.ry, 0, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
          ctx.fill();

          // Pebble body
          ctx.beginPath();
          ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.55;
          ctx.fill();

          // Smooth highlight
          ctx.beginPath();
          ctx.ellipse(-p.rx * 0.25, -p.ry * 0.25, p.rx * 0.5, p.ry * 0.45, 0, 0, Math.PI * 2);
          ctx.fillStyle = p.highlight;
          ctx.globalAlpha = 0.25;
          ctx.fill();
          ctx.restore();
        });

        // 3. Realistic Sunlight Caustics (Gợn sáng phản chiếu hữu cơ)
        ctx.save();
        const cPhase = time * 0.0005;
        ctx.strokeStyle = currentTheme.causticColor;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const cy = ((h * (i + 1)) / 6 + Math.sin(cPhase + i * 1.5) * 35) % h;
          ctx.moveTo(0, cy);
          ctx.bezierCurveTo(
            w * 0.25,
            cy + Math.sin(cPhase * 1.2 + i) * 45,
            w * 0.65,
            cy - Math.cos(cPhase * 1.1 + i) * 45,
            w,
            cy
          );
        }
        ctx.stroke();
        ctx.restore();

        // 4. Update & Draw Food Pellets
        const foods = foodsRef.current;
        for (let i = foods.length - 1; i >= 0; i--) {
          const food = foods[i];
          food.life -= 0.0006 * dt;

          if (food.life <= 0) {
            foods.splice(i, 1);
            continue;
          }

          const bob = Math.sin(time * 0.004 + food.id) * 1.2;

          ctx.save();
          // Drop shadow on water floor
          ctx.beginPath();
          ctx.arc(food.x + 4, food.y + 6, food.radius, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
          ctx.fill();

          // Pellet body
          ctx.beginPath();
          ctx.arc(food.x, food.y + bob, food.radius, 0, Math.PI * 2);
          ctx.fillStyle = "#b45309";
          ctx.fill();

          // Highlight
          ctx.beginPath();
          ctx.arc(food.x - 1, food.y + bob - 1, food.radius * 0.45, 0, Math.PI * 2);
          ctx.fillStyle = "#fbbf24";
          ctx.fill();
          ctx.restore();
        }

        // 5. Update & Draw Living Koi Fish School
        koiListRef.current.forEach((koi) => {
          // --- AI Navigation & Food Scent Tracking ---
          let targetX = -1;
          let targetY = -1;

          if (foods.length > 0) {
            let closestDist = 480;
            let targetFood: FoodPellet | null = null;

            for (const f of foods) {
              const d = Math.hypot(f.x - koi.segments[0].x, f.y - koi.segments[0].y);
              if (d < closestDist) {
                closestDist = d;
                targetFood = f;
              }
            }

            if (targetFood) {
              targetX = targetFood.x;
              targetY = targetFood.y;
              koi.targetSpeed = koi.maxSpeed * 0.85;

              // Eat food pellet when mouth reaches it
              if (closestDist < 18 * koi.scale) {
                const fIdx = foods.findIndex((item) => item.id === targetFood?.id);
                if (fIdx >= 0) {
                  foods.splice(fIdx, 1);
                  // Call safely through ref without re-triggering canvas effect
                  if (onFoodConsumedRef.current) {
                    onFoodConsumedRef.current(1);
                  }

                  // Water mouth ripple
                  ripplesRef.current.push({
                    x: targetFood.x,
                    y: targetFood.y,
                    radius: 4,
                    maxRadius: 36,
                    alpha: 0.85,
                    speed: 2.0,
                    color: "rgba(251, 191, 36, 0.8)",
                  });
                }
              }
            }
          }

          const head = koi.segments[0];
          const margin = 75;

          if (targetX < 0) {
            // Smooth screen bounds steering
            if (head.x < margin) koi.targetAngle = 0 + (Math.random() - 0.5) * 0.5;
            else if (head.x > w - margin) koi.targetAngle = Math.PI + (Math.random() - 0.5) * 0.5;
            else if (head.y < margin) koi.targetAngle = Math.PI / 2 + (Math.random() - 0.5) * 0.5;
            else if (head.y > h - margin) koi.targetAngle = -Math.PI / 2 + (Math.random() - 0.5) * 0.5;
            else {
              if (Math.random() < 0.02) {
                koi.targetAngle += (Math.random() - 0.5) * 1.1;
                koi.targetSpeed = 1.0 + Math.random() * 0.9;
              }
            }
          } else {
            koi.targetAngle = Math.atan2(targetY - head.y, targetX - head.x);
          }

          // Smooth turn damping
          let angleDiff = koi.targetAngle - koi.angle;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          koi.angle += angleDiff * koi.turnSpeed * dt;

          koi.speed += (koi.targetSpeed - koi.speed) * 0.06 * dt;
          koi.swimPhase += koi.speed * 0.11 * dt;
          koi.finPhase += koi.speed * 0.14 * dt;

          // Move Head
          head.x += Math.cos(koi.angle) * koi.speed * dt;
          head.y += Math.sin(koi.angle) * koi.speed * dt;

          // Multi-joint Spine Inverse Kinematics with Natural Sinusoidal Wave
          for (let i = 1; i < koi.segments.length; i++) {
            const prev = koi.segments[i - 1];
            const curr = koi.segments[i];
            const segDist = koi.segmentDistances[i];

            const waveOffset = Math.sin(koi.swimPhase - i * 0.42) * (i * 0.9 * koi.scale);
            const spineAngle = Math.atan2(curr.y - prev.y, curr.x - prev.x);

            const tx = prev.x + Math.cos(spineAngle) * segDist;
            const ty = prev.y + Math.sin(spineAngle) * segDist;

            curr.x = tx + Math.sin(spineAngle) * waveOffset * 0.16;
            curr.y = ty - Math.cos(spineAngle) * waveOffset * 0.16;
          }

          // --- 1. Realistic Soft Drop Shadow on Pond Floor (Depth effect) ---
          ctx.save();
          ctx.beginPath();
          const shadowOffset = 18 * koi.scale;
          const sHead = koi.segments[0];
          const sTail = koi.segments[koi.segments.length - 1];
          const shadowMidX = (sHead.x + sTail.x) / 2 + shadowOffset;
          const shadowMidY = (sHead.y + sTail.y) / 2 + shadowOffset;
          ctx.translate(shadowMidX, shadowMidY);
          ctx.rotate(koi.angle);
          ctx.ellipse(0, 0, 48 * koi.scale, 14 * koi.scale, 0, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
          ctx.fill();
          ctx.restore();

          // --- 2. Draw Translucent Layered Fins (Vây bơi tơ lụa) ---
          const shoulder = koi.segments[2];
          const finAngle = koi.angle;
          const finFlutter = Math.sin(koi.finPhase) * 0.28;

          [-1, 1].forEach((side) => {
            const finBaseX = shoulder.x + Math.cos(finAngle + (side * Math.PI) / 2) * (12 * koi.scale);
            const finBaseY = shoulder.y + Math.sin(finAngle + (side * Math.PI) / 2) * (12 * koi.scale);
            const finDir = finAngle + side * (Math.PI / 3.2 + finFlutter);

            ctx.save();
            ctx.translate(finBaseX, finBaseY);
            ctx.rotate(finDir);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(
              side * 8 * koi.scale,
              -12 * koi.scale,
              side * 18 * koi.scale,
              -26 * koi.scale,
              side * 8 * koi.scale,
              -34 * koi.scale
            );
            ctx.bezierCurveTo(
              side * 2 * koi.scale,
              -24 * koi.scale,
              0,
              -10 * koi.scale,
              0,
              0
            );

            // Silk translucent fin gradient with delicate fin rays
            const finGrad = ctx.createLinearGradient(0, 0, side * 10 * koi.scale, -30 * koi.scale);
            finGrad.addColorStop(0, "rgba(255, 255, 255, 0.85)");
            finGrad.addColorStop(0.6, koi.pattern === "ogon" ? "rgba(251, 191, 36, 0.6)" : "rgba(255, 255, 255, 0.5)");
            finGrad.addColorStop(1, "rgba(255, 255, 255, 0.15)");
            ctx.fillStyle = finGrad;
            ctx.fill();

            // Subtle fin rays
            ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(side * 6 * koi.scale, -28 * koi.scale);
            ctx.moveTo(0, 0);
            ctx.lineTo(side * 12 * koi.scale, -26 * koi.scale);
            ctx.stroke();
            ctx.restore();
          });

          // Caudal Tail Fin (Đuôi cá mềm mại nhiều nếp gấp)
          const tailSeg = koi.segments[koi.segments.length - 1];
          const prevTail = koi.segments[koi.segments.length - 2];
          const tailAngle = Math.atan2(tailSeg.y - prevTail.y, tailSeg.x - prevTail.x);
          const tailWave = Math.sin(koi.swimPhase - 3.6) * 0.45;

          ctx.save();
          ctx.translate(tailSeg.x, tailSeg.y);
          ctx.rotate(tailAngle + tailWave);

          // Flowing fan tail
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(16 * koi.scale, -18 * koi.scale, 40 * koi.scale, -30 * koi.scale, 48 * koi.scale, -15 * koi.scale);
          ctx.bezierCurveTo(38 * koi.scale, 0, 48 * koi.scale, 15 * koi.scale, 40 * koi.scale, 30 * koi.scale);
          ctx.bezierCurveTo(16 * koi.scale, 18 * koi.scale, 0, 0, 0, 0);

          const tailGrad = ctx.createLinearGradient(0, 0, 45 * koi.scale, 0);
          tailGrad.addColorStop(0, "rgba(255, 255, 255, 0.9)");
          tailGrad.addColorStop(0.5, koi.pattern === "ogon" ? "rgba(245, 158, 11, 0.65)" : "rgba(255, 255, 255, 0.6)");
          tailGrad.addColorStop(1, "rgba(255, 255, 255, 0.1)");
          ctx.fillStyle = tailGrad;
          ctx.fill();

          // Tail fin rays
          ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
          ctx.lineWidth = 0.9;
          for (let r = -2; r <= 2; r++) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(42 * koi.scale, r * 9 * koi.scale);
            ctx.stroke();
          }
          ctx.restore();

          // --- 3. Torso Contour with Smooth Spline Outlines ---
          const leftPts: KoiSegment[] = [];
          const rightPts: KoiSegment[] = [];

          for (let i = 0; i < koi.segments.length; i++) {
            const seg = koi.segments[i];
            const nextSeg = koi.segments[Math.min(i + 1, koi.segments.length - 1)];
            const sAngle = Math.atan2(nextSeg.y - seg.y, nextSeg.x - seg.x);
            const wHalf = koi.bodyWidths[i];

            leftPts.push({
              x: seg.x + Math.cos(sAngle + Math.PI / 2) * wHalf,
              y: seg.y + Math.sin(sAngle + Math.PI / 2) * wHalf,
            });
            rightPts.push({
              x: seg.x + Math.cos(sAngle - Math.PI / 2) * wHalf,
              y: seg.y + Math.sin(sAngle - Math.PI / 2) * wHalf,
            });
          }

          ctx.save();
          ctx.beginPath();
          // Rounded Snout / Nose
          ctx.moveTo(
            head.x + Math.cos(koi.angle) * (13 * koi.scale),
            head.y + Math.sin(koi.angle) * (13 * koi.scale)
          );

          // Left curve
          for (let i = 0; i < leftPts.length; i++) {
            ctx.lineTo(leftPts[i].x, leftPts[i].y);
          }

          // Right curve back
          for (let i = rightPts.length - 1; i >= 0; i--) {
            ctx.lineTo(rightPts[i].x, rightPts[i].y);
          }
          ctx.closePath();

          // Smooth base fill
          ctx.fillStyle = koi.baseColor;
          ctx.fill();

          // --- 4. Japanese Hi / Sumi Organic Patches (Clipped to body) ---
          ctx.save();
          ctx.clip();

          koi.patches.forEach((patch) => {
            const seg = koi.segments[patch.segIndex] || head;
            ctx.fillStyle = patch.color;
            ctx.beginPath();
            ctx.ellipse(
              seg.x,
              seg.y,
              patch.radiusX,
              patch.radiusY,
              koi.angle + patch.offsetAngle,
              0,
              Math.PI * 2
            );
            ctx.fill();
          });

          // Tancho Sun Crown
          if (koi.hasCrown) {
            const crownSeg = koi.segments[1];
            ctx.fillStyle = "#dc2626";
            ctx.beginPath();
            ctx.arc(crownSeg.x, crownSeg.y, 8.5 * koi.scale, 0, Math.PI * 2);
            ctx.fill();
          }

          // 3D Dorsal Volumetric Spine Highlight (Glistening wet scales)
          const dorsalGrad = ctx.createLinearGradient(
            head.x,
            head.y,
            tailSeg.x,
            tailSeg.y
          );
          dorsalGrad.addColorStop(0, "rgba(255, 255, 255, 0.45)");
          dorsalGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.2)");
          dorsalGrad.addColorStop(1, "rgba(255, 255, 255, 0.05)");
          ctx.fillStyle = dorsalGrad;
          ctx.fill();

          ctx.restore(); // end clip

          // --- 5. Eyes & Sensory Whiskers (Râu cá chép) ---
          const eyeFwd = 4.5 * koi.scale;
          const eyeSide = 7.0 * koi.scale;

          [-1, 1].forEach((side) => {
            const eyeX = head.x + Math.cos(koi.angle) * eyeFwd + Math.cos(koi.angle + (side * Math.PI) / 2) * eyeSide;
            const eyeY = head.y + Math.sin(koi.angle) * eyeFwd + Math.sin(koi.angle + (side * Math.PI) / 2) * eyeSide;

            // Eye socket
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, 2.2 * koi.scale, 0, Math.PI * 2);
            ctx.fillStyle = "#0c0a09";
            ctx.fill();

            // Specular reflection dot
            ctx.beginPath();
            ctx.arc(eyeX - 0.6, eyeY - 0.6, 0.8 * koi.scale, 0, Math.PI * 2);
            ctx.fillStyle = "#ffffff";
            ctx.fill();

            // Whisker barbel
            const barbX = head.x + Math.cos(koi.angle) * (11 * koi.scale) + Math.cos(koi.angle + (side * Math.PI) / 2) * (4 * koi.scale);
            const barbY = head.y + Math.sin(koi.angle) * (11 * koi.scale) + Math.sin(koi.angle + (side * Math.PI) / 2) * (4 * koi.scale);
            ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(barbX, barbY);
            ctx.quadraticCurveTo(
              barbX + Math.cos(koi.angle + (side * Math.PI) / 3) * (6 * koi.scale),
              barbY + Math.sin(koi.angle + (side * Math.PI) / 3) * (6 * koi.scale),
              barbX + Math.cos(koi.angle + (side * Math.PI) / 2) * (8 * koi.scale),
              barbY + Math.sin(koi.angle + (side * Math.PI) / 2) * (8 * koi.scale)
            );
            ctx.stroke();
          });

          ctx.restore();
        });

        // 6. Draw Realistic Floating Lily Pads & Blooming Lotus Flowers
        lilyPadsRef.current.forEach((pad) => {
          const driftX = Math.sin(time * 0.0008 + pad.driftPhase) * 3;
          const driftY = Math.cos(time * 0.0009 + pad.driftPhase) * 3;
          const px = pad.x + driftX;
          const py = pad.y + driftY;

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(pad.rotation);

          // Deep shadow under pad
          ctx.beginPath();
          ctx.arc(5, 7, pad.radius, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
          ctx.fill();

          // Pad body with notch (V-cut)
          ctx.beginPath();
          ctx.arc(0, 0, pad.radius, pad.notchAngle / 2, Math.PI * 2 - pad.notchAngle / 2);
          ctx.lineTo(0, 0);
          ctx.closePath();

          const padGrad = ctx.createRadialGradient(0, 0, 3, 0, 0, pad.radius);
          padGrad.addColorStop(0, currentTheme.leafBase);
          padGrad.addColorStop(0.75, currentTheme.leafDark);
          padGrad.addColorStop(1, "#022c22");
          ctx.fillStyle = padGrad;
          ctx.fill();

          // Leaf radiating veins
          ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
          ctx.lineWidth = 1.3;
          for (let a = 0; a < 7; a++) {
            const vAngle = (Math.PI * 2 * a) / 8 + 0.2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(vAngle) * (pad.radius * 0.88), Math.sin(vAngle) * (pad.radius * 0.88));
            ctx.stroke();
          }

          // Shimmering morning dewdrop
          ctx.beginPath();
          ctx.arc(pad.radius * 0.22, -pad.radius * 0.18, 3.8, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
          ctx.fill();
          ctx.beginPath();
          ctx.arc(pad.radius * 0.22 - 1, -pad.radius * 0.18 - 1, 1.2, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();

          // Blooming Multi-layered Lotus (Hoa sen ngát hương)
          if (pad.hasFlower) {
            ctx.save();
            ctx.translate(pad.radius * 0.38, 0);

            // Outer Petal Tier
            for (let p = 0; p < 8; p++) {
              ctx.rotate((Math.PI * 2) / 8);
              ctx.beginPath();
              ctx.ellipse(0, -11, 5, 13, 0, 0, Math.PI * 2);
              ctx.fillStyle = pad.flowerColor;
              ctx.globalAlpha = 0.9;
              ctx.fill();
            }

            // Inner Petal Tier
            ctx.rotate(Math.PI / 8);
            for (let p = 0; p < 6; p++) {
              ctx.rotate((Math.PI * 2) / 6);
              ctx.beginPath();
              ctx.ellipse(0, -7, 4, 9, 0, 0, Math.PI * 2);
              ctx.fillStyle = "#fbcfe8";
              ctx.globalAlpha = 0.95;
              ctx.fill();
            }

            // Golden Lotus Seedpod Core
            ctx.beginPath();
            ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
            ctx.fillStyle = "#eab308";
            ctx.globalAlpha = 1.0;
            ctx.fill();

            ctx.restore();
          }

          ctx.restore();
        });

        // 7. Floating Sakura Petals
        petalsRef.current.forEach((petal) => {
          petal.x += petal.vx * dt;
          petal.y += petal.vy * dt;
          petal.rotation += petal.spin * dt;

          if (petal.x < -20) petal.x = w + 20;
          if (petal.x > w + 20) petal.x = -20;
          if (petal.y < -20) petal.y = h + 20;
          if (petal.y > h + 20) petal.y = -20;

          ctx.save();
          ctx.translate(petal.x, petal.y);
          ctx.rotate(petal.rotation);
          ctx.scale(petal.scale, petal.scale);

          // Shadow
          ctx.beginPath();
          ctx.ellipse(2, 3, 7, 4.5, 0, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
          ctx.fill();

          // Petal
          ctx.beginPath();
          ctx.ellipse(0, 0, 7, 4.5, 0, 0, Math.PI * 2);
          ctx.fillStyle = petal.color;
          ctx.globalAlpha = 0.8;
          ctx.fill();
          ctx.restore();
        });

        // 8. Water Wave Rings & Shockwaves
        for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
          const r = ripplesRef.current[i];
          r.radius += r.speed * dt;
          r.alpha -= (r.isShockwave ? 0.008 : 0.013) * dt;

          if (r.alpha <= 0 || r.radius >= r.maxRadius || r.radius <= 0) {
            ripplesRef.current.splice(i, 1);
            continue;
          }

          const safeRadius = Math.max(0, r.radius);

          ctx.save();
          ctx.beginPath();
          ctx.arc(r.x, r.y, safeRadius, 0, Math.PI * 2);
          ctx.strokeStyle = r.color;
          ctx.globalAlpha = Math.max(0, r.alpha);
          ctx.lineWidth = r.isShockwave ? 3.5 : 1.8;
          ctx.stroke();

          // Refraction inner echo ring
          if (safeRadius > 16) {
            ctx.beginPath();
            ctx.arc(r.x, r.y, safeRadius * 0.78, 0, Math.PI * 2);
            ctx.globalAlpha = Math.max(0, r.alpha * 0.4);
            ctx.lineWidth = 1.1;
            ctx.stroke();
          }
          ctx.restore();
        }

        animId = requestAnimationFrame(render);
      };

      animId = requestAnimationFrame(render);

      return () => {
        cancelAnimationFrame(animId);
        ro.disconnect();
      };
    }, []); // Empty dependency array ensures continuous silky smooth 60fps rendering without re-trigger or flicker!

    return (
      <div
        ref={containerRef}
        className={cn(
          "relative w-full h-full min-h-[360px] overflow-hidden select-none touch-none rounded-3xl",
          className
        )}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          className={cn(
            "absolute inset-0 w-full h-full",
            interactiveMode === "feed" ? "cursor-cell" : "cursor-crosshair"
          )}
        />
      </div>
    );
  }
);

KoiPondCanvas.displayName = "KoiPondCanvas";
