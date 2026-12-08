"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Volume2, VolumeX } from "lucide-react";
import { getCatJumpHighScore, saveCatJumpHighScore } from "@/lib/history";

interface CatJumpGameProps {
  compact?: boolean;
  lang?: "th" | "en";
  readyDownloadUrl?: string | null;
  readyFilename?: string | null;
}

interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "doc" | "scissors" | "plane";
  phase?: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
}

export default function CatJumpGame({
  compact = false,
  lang = "th",
  readyDownloadUrl,
  readyFilename,
}: CatJumpGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spriteRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [gameState, setGameState] = useState<"idle" | "playing" | "gameover">("idle");
  const [muted, setMuted] = useState(false);

  const stateRef = useRef({
    running: false,
    gameover: false,
    score: 0,
    speed: 5.5,
    frame: 0,
    catY: 0,
    catVy: 0,
    jumpsLeft: 2,
    ducking: false,
    obstacles: [] as Obstacle[],
    particles: [] as Particle[],
    nextSpawn: 48,
    muted: false,
  });

  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    setHighScore(getCatJumpHighScore());
  }, []);

  // Pre-load already-transparent /cat-mascot.png?v=2 so white fur stays crisp on grid canvas
  useEffect(() => {
    const img = new Image();
    img.src = "/cat-mascot.png?v=2";
    img.onload = () => {
      const off = document.createElement("canvas");
      off.width = 96;
      off.height = 96;
      const octx = off.getContext("2d");
      if (!octx) return;
      octx.drawImage(img, 0, 0, 96, 96);
      spriteRef.current = off;
    };
  }, []);

  useEffect(() => {
    stateRef.current.muted = muted;
  }, [muted]);

  const playSound = useCallback((type: "jump" | "double" | "score" | "hit") => {
    if (stateRef.current.muted || typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      const now = ctx.currentTime;

      if (type === "jump") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(360, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.1);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.start(now);
        osc.stop(now + 0.11);
      } else if (type === "double") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(540, now);
        osc.frequency.exponentialRampToValueAtTime(900, now + 0.11);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.12);
      } else if (type === "score") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(784, now);
        osc.frequency.setValueAtTime(1046, now + 0.06);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.18);
      } else if (type === "hit") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(70, now + 0.2);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
      }
    } catch {
      // ignore
    }
  }, []);

  const spawnParticles = useCallback((x: number, y: number, count = 6) => {
    for (let i = 0; i < count; i++) {
      stateRef.current.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 3.8,
        vy: -Math.random() * 3 - 0.5,
        life: 1,
        size: Math.random() * 3 + 1.5,
      });
    }
  }, []);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.running = true;
    s.gameover = false;
    s.score = 0;
    s.speed = 5.4;
    s.frame = 0;
    s.catY = 0;
    s.catVy = 0;
    s.jumpsLeft = 2;
    s.ducking = false;
    s.obstacles = [];
    s.particles = [];
    s.nextSpawn = 45;
    setScore(0);
    setGameState("playing");
  }, []);

  const triggerJump = useCallback(() => {
    const s = stateRef.current;
    if (!s.running) {
      startGame();
      return;
    }
    if (s.jumpsLeft > 0) {
      const isDouble = s.jumpsLeft === 1 && s.catY > 4;
      s.catVy = isDouble ? 10.6 : 12.2;
      s.jumpsLeft -= 1;
      s.ducking = false;
      playSound(isDouble ? "double" : "jump");
      spawnParticles(92, 174 - s.catY, isDouble ? 8 : 5);
    }
  }, [playSound, spawnParticles, startGame]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        triggerJump();
      } else if (e.code === "ArrowDown" || e.code === "KeyS") {
        e.preventDefault();
        stateRef.current.ducking = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "ArrowDown" || e.code === "KeyS") {
        stateRef.current.ducking = false;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [triggerJump]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 640;
    const H = 210;
    const GROUND_Y = 172;
    const CAT_X = 72;

    let rafId = 0;

    const drawDocumentObstacle = (x: number, y: number, w: number, h: number) => {
      ctx.save();
      ctx.strokeStyle = "#18181b";
      ctx.fillStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w - 9, y);
      ctx.lineTo(x + w, y + 9);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Folded corner
      ctx.beginPath();
      ctx.moveTo(x + w - 9, y);
      ctx.lineTo(x + w - 9, y + 9);
      ctx.lineTo(x + w, y + 9);
      ctx.stroke();

      // Text lines inside document
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 6, y + 16);
      ctx.lineTo(x + w - 6, y + 16);
      ctx.moveTo(x + 6, y + 23);
      ctx.lineTo(x + w - 6, y + 23);
      ctx.moveTo(x + 6, y + 30);
      ctx.lineTo(x + w - 10, y + 30);
      ctx.stroke();
      ctx.restore();
    };

    const drawScissorsObstacle = (x: number, y: number, w: number, h: number) => {
      ctx.save();
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 2.1;
      ctx.lineCap = "round";
      // Blades
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 2);
      ctx.lineTo(x + w - 5, y + h - 8);
      ctx.moveTo(x + w - 4, y + 2);
      ctx.lineTo(x + 5, y + h - 8);
      ctx.stroke();
      // Handles
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x + 6, y + h - 6, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + w - 6, y + h - 6, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const drawPaperPlane = (x: number, y: number, w: number, phase: number) => {
      ctx.save();
      const dy = Math.sin(phase) * 4;
      ctx.strokeStyle = "#18181b";
      ctx.fillStyle = "#ffffff";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x, y + 9 + dy);
      ctx.lineTo(x + w, y + 2 + dy);
      ctx.lineTo(x + w - 6, y + 16 + dy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const loop = () => {
      const s = stateRef.current;
      s.frame += 1;

      // Crisp Minimal Stationery Grid Paper Background
      ctx.fillStyle = "#fafafa";
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = "rgba(17, 17, 17, 0.055)";
      ctx.lineWidth = 1;
      const gridStep = 24;
      const scrollOffset = s.running ? (s.frame * s.speed * 0.4) % gridStep : 0;
      for (let gx = -scrollOffset; gx < W; gx += gridStep) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 0; gy < H; gy += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // Crisp Thin Black Horizon Line
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(W, GROUND_Y);
      ctx.stroke();

      // Update physics
      if (s.running) {
        const gravity = s.ducking ? 1.25 : 0.68;
        s.catY += s.catVy;
        s.catVy -= gravity;
        if (s.catY <= 0) {
          s.catY = 0;
          s.catVy = 0;
          s.jumpsLeft = 2;
        }

        s.speed = Math.min(11.2, 5.4 + s.score * 0.004);
        if (s.frame % 4 === 0) {
          s.score += 1;
          setScore(s.score);
          if (s.score > 0 && s.score % 100 === 0) playSound("score");
        }

        s.nextSpawn -= 1;
        if (s.nextSpawn <= 0) {
          const r = Math.random();
          if (s.score > 80 && r > 0.72) {
            s.obstacles.push({ x: W + 20, y: GROUND_Y - 50, w: 30, h: 18, kind: "plane", phase: 0 });
          } else if (r > 0.45) {
            s.obstacles.push({ x: W + 20, y: GROUND_Y - 38, w: 28, h: 38, kind: "doc" });
          } else {
            s.obstacles.push({ x: W + 20, y: GROUND_Y - 30, w: 28, h: 30, kind: "scissors" });
          }
          s.nextSpawn = Math.max(38, Math.floor(86 - s.speed * 4 + Math.random() * 42));
        }

        const catH = s.ducking ? 34 : 48;
        const catW = 36;
        const catTop = GROUND_Y - s.catY - catH;
        const catLeft = CAT_X + 8;

        for (let i = s.obstacles.length - 1; i >= 0; i--) {
          const ob = s.obstacles[i];
          ob.x -= s.speed;
          if (ob.kind === "plane") ob.phase = (ob.phase || 0) + 0.2;
          if (ob.x + ob.w < -20) {
            s.obstacles.splice(i, 1);
            continue;
          }
          if (
            catLeft < ob.x + ob.w - 6 &&
            catLeft + catW > ob.x + 6 &&
            catTop < ob.y + ob.h - 6 &&
            catTop + catH > ob.y + 6
          ) {
            s.running = false;
            s.gameover = true;
            const best = saveCatJumpHighScore(s.score);
            setHighScore(best);
            setGameState("gameover");
            playSound("hit");
            spawnParticles(CAT_X + 26, GROUND_Y - s.catY - 22, 12);
          }
        }
      }

      // Draw Obstacles
      for (const ob of s.obstacles) {
        if (ob.kind === "doc") drawDocumentObstacle(ob.x, ob.y, ob.w, ob.h);
        else if (ob.kind === "scissors") drawScissorsObstacle(ob.x, ob.y, ob.w, ob.h);
        else drawPaperPlane(ob.x, ob.y, ob.w, ob.phase || 0);
      }

      // Draw Hooded Kitten Sprite
      const drawSize = s.ducking ? 44 : 56;
      const bounceY = s.running && s.catY === 0 ? Math.abs(Math.sin(s.frame * 0.28)) * 4 : 0;
      const catDrawY = GROUND_Y - s.catY - drawSize + 4 - bounceY;

      // Ground shadow under cat
      const shadowScale = Math.max(0.35, 1 - s.catY / 140);
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.beginPath();
      ctx.ellipse(CAT_X + 28, GROUND_Y + 2, 16 * shadowScale, 3 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      if (spriteRef.current) {
        ctx.save();
        if (s.catY > 2) {
          ctx.translate(CAT_X + 28, catDrawY + drawSize / 2);
          ctx.rotate(-0.12);
          ctx.drawImage(spriteRef.current, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
        } else {
          ctx.drawImage(spriteRef.current, CAT_X, catDrawY, drawSize, drawSize);
        }
        ctx.restore();
      } else {
        ctx.fillStyle = "#18181b";
        ctx.beginPath();
        ctx.roundRect(CAT_X + 8, catDrawY + 10, 36, 36, 12);
        ctx.fill();
      }

      // Dust Particles
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.14;
        p.life -= 0.04;
        if (p.life <= 0) {
          s.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.life * 0.45;
        ctx.fillStyle = "#52525b";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [playSound, spawnParticles]);

  const pad4 = (n: number) => String(n).padStart(4, "0");

  return (
    <div className="minimal-card w-full rounded-[24px] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="rounded-full bg-neutral-900 px-3.5 py-1 text-xs font-bold text-white dark:bg-white dark:text-neutral-900">
            Cat Jump
          </span>
          {!compact && (
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              {lang === "th"
                ? "กด Space / แตะหน้าจอเพื่อพาน้องแมวกระโดดหลบกองเอกสาร"
                : "Press Space / Tap to jump over documents & scissors"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 font-mono text-xs font-bold tracking-wider">
          <span className="text-neutral-400">
            BEST <strong className="text-neutral-800 dark:text-neutral-200">{pad4(highScore)}</strong>
          </span>
          <span className="text-neutral-400">
            SCORE <strong className="text-neutral-900 dark:text-white">{pad4(score)}</strong>
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="rounded-full border border-neutral-200 p-1.5 text-neutral-500 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
            title={muted ? "Unmute" : "Mute"}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-neutral-200/80 dark:border-neutral-800">
        <canvas
          ref={canvasRef}
          width={640}
          height={210}
          onClick={triggerJump}
          className="block w-full cursor-pointer select-none touch-manipulation"
        />

        {gameState === "idle" && (
          <button
            type="button"
            onClick={startGame}
            className="absolute inset-0 flex items-center justify-center bg-white/30 backdrop-blur-[1px] transition hover:bg-white/15"
          >
            <span className="squish-btn rounded-full bg-neutral-900 px-5 py-2.5 text-xs font-bold text-white shadow-lg">
              {lang === "th" ? "กด Space หรือคลิกเพื่อเริ่มกระโดด →" : "Press Space or Click to Play →"}
            </span>
          </button>
        )}

        {gameState === "gameover" && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/55 backdrop-blur-[2px]">
            <div className="animate-fade-up rounded-2xl border border-neutral-200 bg-white px-6 py-4 text-center shadow-xl">
              <p className="text-sm font-extrabold text-neutral-900">
                {lang === "th" ? "เหมียวชนกองเอกสารแล้ว!" : "Meow! Hit a document!"}
              </p>
              <p className="mt-1 font-mono text-xs text-neutral-500">
                SCORE {pad4(score)} • BEST {pad4(highScore)}
              </p>
              <button
                type="button"
                onClick={startGame}
                className="squish-btn mt-3 inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2 text-xs font-bold text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {lang === "th" ? "เล่นอีกครั้ง" : "Play Again"}
              </button>
            </div>
          </div>
        )}
      </div>

      {readyDownloadUrl && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-neutral-900 px-4 py-3 text-white dark:bg-white dark:text-neutral-900">
          <span className="text-xs font-bold">
            {lang === "th" ? "เสร็จเรียบร้อยแล้ว! พร้อมดาวน์โหลดได้เลย" : "Done! Your file is ready"}
          </span>
          <a
            href={readyDownloadUrl}
            download={readyFilename || "output"}
            className="squish-btn rounded-full bg-white px-4 py-1.5 text-xs font-extrabold text-neutral-900 dark:bg-neutral-900 dark:text-white"
          >
            {lang === "th" ? "ดูผลลัพธ์เลย →" : "Download →"}
          </a>
        </div>
      )}
    </div>
  );
}
