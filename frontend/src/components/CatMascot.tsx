"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_PET,
  expForNextLevel,
  feedPet,
  getPetTitle,
  loadPetState,
  petCatAction,
  PetState,
  togglePetSleep,
} from "@/lib/pet";

export type CatMood = "happy" | "excited" | "working" | "celebrate";

interface CatMascotProps {
  mood?: CatMood;
  size?: number;
  interactive?: boolean;
  bubbleText?: string;
  showTamagotchi?: boolean;
  lang?: "th" | "en";
}

const IDLE_THOUGHTS_TH = [
  "ส่งไฟล์มาได้เลย เมี้ยว~",
  "มี PDF ให้ช่วยแก้สระลอยไหม?",
  "อยากกินปลาทูจัง 🐟",
  "ลูบหัวหน่อยสิ เมี้ยว~",
  "พร้อมทำงานแล้ว!",
];

const IDLE_THOUGHTS_EN = [
  "Drop any file here, meow~",
  "Got a PDF to convert?",
  "Craving a fish treat 🐟",
  "Pet my head please~",
  "Ready to help!",
];

export default function CatMascot({
  mood = "happy",
  size = 116,
  interactive = true,
  bubbleText,
  showTamagotchi = false,
  lang = "th",
}: CatMascotProps) {
  const [pet, setPet] = useState<PetState>(DEFAULT_PET);
  const [actionAnim, setActionAnim] = useState<"idle" | "curious" | "munch" | "joy">("idle");
  const [wanderX, setWanderX] = useState(0);
  const [facingLeft, setFacingLeft] = useState(false);
  const [tempBubble, setTempBubble] = useState<string | null>(null);
  const [idleThoughtIdx, setIdleThoughtIdx] = useState(0);
  const [particles, setParticles] = useState<{ id: number; emoji: string; kind: "heart" | "treat" }[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    setPet(loadPetState());
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<PetState>).detail;
      if (detail) setPet(detail);
    };
    window.addEventListener("convertcat:pet-updated", onUpdate);
    return () => window.removeEventListener("convertcat:pet-updated", onUpdate);
  }, []);

  // Autonomous living pet behaviors (gentle wandering, curious head tilt, idle thoughts)
  useEffect(() => {
    if (!showTamagotchi) return;
    const interval = setInterval(() => {
      if (pet.sleeping) return;
      const roll = Math.random();
      if (roll < 0.35) {
        const nextX = Math.floor((Math.random() - 0.5) * 44);
        setFacingLeft(nextX < wanderX);
        setWanderX(nextX);
      } else if (roll < 0.65) {
        setActionAnim("curious");
        setTimeout(() => setActionAnim("idle"), 1800);
      } else {
        setIdleThoughtIdx((i) => (i + 1) % IDLE_THOUGHTS_TH.length);
      }
    }, 4200);
    return () => clearInterval(interval);
  }, [showTamagotchi, pet.sleeping, wanderX]);

  const playCuteSfx = useCallback((kind: "meow" | "chomp" | "levelup") => {
    if (typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (kind === "meow") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(580, now);
        osc.frequency.exponentialRampToValueAtTime(840, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.2);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
      } else if (kind === "chomp") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.setValueAtTime(480, now + 0.07);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.16);
      } else {
        osc.type = "sine";
        osc.frequency.setValueAtTime(659, now);
        osc.frequency.setValueAtTime(880, now + 0.08);
        osc.frequency.setValueAtTime(1174, now + 0.16);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      }
    } catch {
      // ignore
    }
  }, []);

  const flashBubble = (msg: string, ms = 1600) => {
    setTempBubble(msg);
    setTimeout(() => setTempBubble((cur) => (cur === msg ? null : cur)), ms);
  };

  const spawnParticle = (emoji: string, kind: "heart" | "treat") => {
    const id = Date.now() + Math.random();
    setParticles((prev) => [...prev.slice(-5), { id, emoji, kind }]);
    setTimeout(() => {
      setParticles((prev) => prev.filter((p) => p.id !== id));
    }, 950);
  };

  const handlePet = () => {
    if (!interactive) return;
    const { next, leveledUp } = petCatAction(pet);
    setPet(next);
    setActionAnim("joy");
    setTimeout(() => setActionAnim("idle"), 1100);
    spawnParticle("🤍", "heart");
    spawnParticle("✨", "heart");
    playCuteSfx(leveledUp ? "levelup" : "meow");
    flashBubble(
      leveledUp
        ? lang === "th" ? `อัปเลเวล Lv.${next.level} แล้ว! 🎉` : `Level Up! Lv.${next.level} 🎉`
        : lang === "th" ? "ครืดคราด~ เมี้ยว 🐾" : "Purr~ Meow 🐾"
    );
  };

  const handleFeed = () => {
    const { next, leveledUp } = feedPet(pet);
    setPet(next);
    setActionAnim("munch");
    setTimeout(() => setActionAnim("idle"), 1100);
    spawnParticle("🐟", "treat");
    playCuteSfx(leveledUp ? "levelup" : "chomp");
    flashBubble(
      leveledUp
        ? lang === "th" ? `อิ่มอร่อย! อัปเป็น Lv.${next.level} 🎉` : `Yum! Lv.${next.level} 🎉`
        : lang === "th" ? "งั่มๆ อร่อยจัง 🐟" : "Nom nom! Tasty 🐟"
    );
  };

  const handleToggleSleep = () => {
    const next = togglePetSleep(pet);
    setPet(next);
    flashBubble(
      next.sleeping
        ? lang === "th" ? "ขอพักงีบแป๊บนะ... Zzz" : "Taking a quick nap... Zzz"
        : lang === "th" ? "ตื่นแล้ว! พร้อมลุย ✨" : "Awake and ready! ✨"
    );
  };

  const imgAnimClass = pet.sleeping && showTamagotchi
    ? "animate-cat-sleep"
    : mood === "excited" || mood === "celebrate" || actionAnim === "joy"
    ? "animate-cat-joy"
    : actionAnim === "munch"
    ? "animate-cat-munch"
    : actionAnim === "curious"
    ? "animate-cat-curious"
    : "animate-cat-breathe";

  const activeBubble =
    tempBubble ||
    bubbleText ||
    (showTamagotchi
      ? pet.sleeping
        ? "Zzz... 💤"
        : lang === "th"
        ? IDLE_THOUGHTS_TH[idleThoughtIdx]
        : IDLE_THOUGHTS_EN[idleThoughtIdx]
      : undefined);

  const expNeeded = expForNextLevel(pet.level);
  const expPct = Math.min(100, Math.round((pet.exp / expNeeded) * 100));

  return (
    <div className="relative inline-flex w-full flex-col items-center select-none">
      {/* Top Level Pill when in Tamagotchi mode */}
      {showTamagotchi && (
        <div className="mb-2 flex items-center gap-2 text-[11px] font-bold">
          <span className="rounded-full bg-neutral-900 px-2.5 py-0.5 font-mono text-[10px] text-white dark:bg-white dark:text-neutral-900">
            Lv.{pet.level}
          </span>
          <span className="text-neutral-500 dark:text-neutral-400">
            {getPetTitle(pet.level, lang)}
          </span>
        </div>
      )}

      {/* Speech Bubble */}
      {activeBubble && (
        <div className="animate-fade-up mb-1.5 rounded-full border border-neutral-200/90 bg-white px-3.5 py-1 text-xs font-bold text-neutral-700 shadow-2xs dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
          {activeBubble}
        </div>
      )}

      {/* Living Wandering Stage */}
      <div className="relative flex items-center justify-center py-1">
        {/* Sleeping Zzz */}
        {showTamagotchi && pet.sleeping && (
          <span className="animate-zzz pointer-events-none absolute -right-2 top-1 font-mono text-xs font-bold text-neutral-400">
            Zzz
          </span>
        )}

        {/* Floating Hearts / Fish Treats */}
        {particles.map((p, idx) => (
          <span
            key={p.id}
            style={{ left: `${36 + (idx % 3) * 16}%` }}
            className={`pointer-events-none absolute -top-2 z-10 text-base ${
              p.kind === "treat" ? "animate-treat" : "animate-heart-float"
            }`}
          >
            {p.emoji}
          </span>
        ))}

        <div
          style={{
            transform: showTamagotchi
              ? `translateX(${pet.sleeping ? 0 : wanderX}px)`
              : undefined,
            transition: "transform 1.1s cubic-bezier(0.34, 1.3, 0.64, 1)",
          }}
        >
          <button
            type="button"
            onClick={handlePet}
            title={interactive ? (lang === "th" ? "คลิกลูบหัวน้องแมว~" : "Click to pet!") : undefined}
            className={`relative focus:outline-none ${interactive ? "cursor-pointer" : "cursor-default"}`}
          >
            <div
              style={{
                transform: facingLeft && showTamagotchi && !pet.sleeping ? "scaleX(-1)" : "scaleX(1)",
                transition: "transform 0.35s ease",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/cat-mascot.png?v=2"
                alt="ConvertCat Living Pet"
                width={size}
                height={size}
                style={{ width: size, height: size }}
                className={`${imgAnimClass} object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.07)]`}
              />
            </div>
            {/* Soft dynamic ground shadow */}
            <div className="mx-auto -mt-1.5 h-2 w-16 rounded-full bg-black/8 blur-[2px] dark:bg-white/10" />
          </button>
        </div>
      </div>

      {/* Minimal Tamagotchi Stats + Care Actions */}
      {showTamagotchi && (
        <div className="mt-2.5 w-full max-w-[260px] space-y-2.5">
          {/* Compact Monochrome Stat Meters */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-neutral-200/70 bg-white/90 px-3 py-2 text-[10px] dark:border-neutral-800 dark:bg-neutral-900/90">
            <div>
              <div className="flex justify-between font-bold text-neutral-500">
                <span>🐟</span>
                <span>{pet.hunger}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                <div
                  className="h-full rounded-full bg-neutral-800 transition-all duration-300 dark:bg-neutral-200"
                  style={{ width: `${pet.hunger}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-bold text-neutral-500">
                <span>🤍</span>
                <span>{pet.happiness}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                <div
                  className="h-full rounded-full bg-neutral-800 transition-all duration-300 dark:bg-neutral-200"
                  style={{ width: `${pet.happiness}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-bold text-neutral-500">
                <span>⚡</span>
                <span>{pet.energy}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                <div
                  className="h-full rounded-full bg-neutral-800 transition-all duration-300 dark:bg-neutral-200"
                  style={{ width: `${pet.energy}%` }}
                />
              </div>
            </div>
          </div>

          {/* Care Buttons */}
          <div className="flex items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={handleFeed}
              className="squish-btn rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-bold text-neutral-700 hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
            >
              🐟 {lang === "th" ? "ให้อาหาร" : "Feed"}
            </button>
            <button
              type="button"
              onClick={handlePet}
              className="squish-btn rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-bold text-neutral-700 hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
            >
              🤍 {lang === "th" ? "ลูบหัว" : "Pet"}
            </button>
            <button
              type="button"
              onClick={handleToggleSleep}
              className="squish-btn rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-bold text-neutral-700 hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
            >
              {pet.sleeping
                ? lang === "th" ? "☀️ ปลุก" : "☀️ Wake"
                : lang === "th" ? "💤 งีบ" : "💤 Nap"}
            </button>
          </div>

          {/* Subtle EXP progress */}
          <div className="flex items-center gap-2 px-1 text-[10px] font-mono text-neutral-400">
            <span>EXP</span>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-neutral-200/80 dark:bg-neutral-800">
              <div
                className="h-full rounded-full bg-neutral-900 transition-all duration-500 dark:bg-white"
                style={{ width: `${expPct}%` }}
              />
            </div>
            <span>
              {pet.exp}/{expNeeded}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
