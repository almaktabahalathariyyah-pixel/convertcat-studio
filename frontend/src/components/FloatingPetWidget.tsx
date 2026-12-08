"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { X, ChevronDown } from "lucide-react";
import { useApp } from "@/components/AppContext";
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

const Cat3DCanvas = dynamic(() => import("@/components/Cat3DCanvas"), { ssr: false });

const CORNER_THOUGHTS_TH = [
  "มีไฟล์ให้ช่วยแปลงไหม เมี้ยว~",
  "หิวปลาทูจัง 🐟",
  "คลิกที่ตัวเราเพื่อดูแลได้นะ!",
  "แปลงไฟล์เสร็จได้ EXP ด้วย ✨",
];

const CORNER_THOUGHTS_EN = [
  "Need help converting? Meow~",
  "Craving a fish treat 🐟",
  "Click me to open care menu!",
  "Convert files to level me up ✨",
];

const HIDDEN_KEY = "convertcat_pet_hidden_v1";

export default function FloatingPetWidget() {
  const { lang } = useApp();
  const [pet, setPet] = useState<PetState>(DEFAULT_PET);
  const [hidden, setHidden] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [actionAnim, setActionAnim] = useState<"idle" | "joy" | "munch" | "curious">("idle");
  const [bubble, setBubble] = useState<string | null>(null);
  const [particles, setParticles] = useState<{ id: number; emoji: string; kind: "heart" | "treat" }[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    setPet(loadPetState());
    setHidden(localStorage.getItem(HIDDEN_KEY) === "1");

    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<PetState>).detail;
      if (detail) {
        setPet(detail);
        setActionAnim("joy");
        setTimeout(() => setActionAnim("idle"), 1200);
      }
    };
    window.addEventListener("convertcat:pet-updated", onUpdate);
    return () => window.removeEventListener("convertcat:pet-updated", onUpdate);
  }, []);

  // Occasional autonomous idle wiggle & cute thought bubble
  useEffect(() => {
    if (hidden) return;
    const timer = setInterval(() => {
      if (pet.sleeping) return;
      const r = Math.random();
      if (r < 0.45) {
        setActionAnim("curious");
        setTimeout(() => setActionAnim("idle"), 1800);
      } else if (r < 0.72) {
        const list = lang === "th" ? CORNER_THOUGHTS_TH : CORNER_THOUGHTS_EN;
        const msg = list[Math.floor(Math.random() * list.length)];
        setBubble(msg);
        setTimeout(() => setBubble((cur) => (cur === msg ? null : cur)), 3200);
      }
    }, 9000);
    return () => clearInterval(timer);
  }, [hidden, pet.sleeping, lang]);

  const playSfx = useCallback((kind: "meow" | "chomp" | "levelup") => {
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

  const flashBubble = (msg: string, ms = 1800) => {
    setBubble(msg);
    setTimeout(() => setBubble((cur) => (cur === msg ? null : cur)), ms);
  };

  const spawnParticle = (emoji: string, kind: "heart" | "treat") => {
    const id = Date.now() + Math.random();
    setParticles((prev) => [...prev.slice(-4), { id, emoji, kind }]);
    setTimeout(() => setParticles((prev) => prev.filter((p) => p.id !== id)), 950);
  };

  const handleHide = () => {
    setHidden(true);
    setPanelOpen(false);
    localStorage.setItem(HIDDEN_KEY, "1");
  };

  const handleShow = () => {
    setHidden(false);
    localStorage.setItem(HIDDEN_KEY, "0");
    flashBubble(lang === "th" ? "กลับมาแล้ว เมี้ยว~ 🐾" : "I'm back! Meow~ 🐾");
  };

  const handleFeed = () => {
    const { next, leveledUp } = feedPet(pet);
    setPet(next);
    setActionAnim("munch");
    setTimeout(() => setActionAnim("idle"), 1100);
    spawnParticle("🐟", "treat");
    playSfx(leveledUp ? "levelup" : "chomp");
    flashBubble(
      leveledUp
        ? lang === "th" ? `อัปเลเวล Lv.${next.level}! 🎉` : `Level Up! Lv.${next.level} 🎉`
        : lang === "th" ? "งั่มๆ อร่อยจัง 🐟" : "Yum! Tasty 🐟"
    );
  };

  const handlePet = () => {
    const { next, leveledUp } = petCatAction(pet);
    setPet(next);
    setActionAnim("joy");
    setTimeout(() => setActionAnim("idle"), 1100);
    spawnParticle("🤍", "heart");
    spawnParticle("✨", "heart");
    playSfx(leveledUp ? "levelup" : "meow");
    flashBubble(
      leveledUp
        ? lang === "th" ? `อัปเลเวล Lv.${next.level}! 🎉` : `Level Up! Lv.${next.level} 🎉`
        : lang === "th" ? "ครืดคราด~ เมี้ยว 🐾" : "Purr~ Meow 🐾"
    );
  };

  const handleSleep = () => {
    const next = togglePetSleep(pet);
    setPet(next);
    flashBubble(
      next.sleeping
        ? lang === "th" ? "ขอพักงีบแป๊บนะ Zzz" : "Quick nap... Zzz"
        : lang === "th" ? "ตื่นแล้ว! ✨" : "Awake! ✨"
    );
  };

  // Minimized tiny pill when closed
  if (hidden) {
    return (
      <button
        type="button"
        onClick={handleShow}
        title={lang === "th" ? "เรียกน้องแมว 3D กลับมา" : "Show 3D Cat Companion"}
        className="squish-btn fixed bottom-5 right-5 z-40 inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white/95 px-3 py-2 text-xs font-bold text-neutral-700 shadow-lg backdrop-blur-md hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900/95 dark:text-neutral-200"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/cat-mascot.png?v=2" alt="Cat" className="h-6 w-6 object-contain" />
        <span className="hidden sm:inline">{lang === "th" ? "เรียกน้องแมว" : "Pet"}</span>
      </button>
    );
  }

  const expNeeded = expForNextLevel(pet.level);
  const expPct = Math.min(100, Math.round((pet.exp / expNeeded) * 100));

  return (
    <div
      ref={containerRef}
      className="fixed bottom-4 right-4 z-40 flex flex-col items-end select-none sm:bottom-5 sm:right-5"
    >
      {/* Expandable Minimal Tamagotchi Care Panel */}
      {panelOpen && (
        <div className="animate-fade-up minimal-card mb-2.5 w-64 rounded-[22px] p-3.5 shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-neutral-900 px-2 py-0.5 font-mono text-[10px] font-bold text-white dark:bg-white dark:text-neutral-900">
                Lv.{pet.level}
              </span>
              <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                {getPetTitle(pet.level, lang)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              className="rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800"
              title="Collapse"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 3 Compact Stat Bars */}
          <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl bg-neutral-50 p-2 text-[10px] dark:bg-neutral-800/70">
            <div>
              <div className="flex justify-between font-bold text-neutral-500">
                <span>🐟</span>
                <span>{pet.hunger}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
                <div className="h-full rounded-full bg-neutral-900 dark:bg-white" style={{ width: `${pet.hunger}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-bold text-neutral-500">
                <span>🤍</span>
                <span>{pet.happiness}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
                <div className="h-full rounded-full bg-neutral-900 dark:bg-white" style={{ width: `${pet.happiness}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-bold text-neutral-500">
                <span>⚡</span>
                <span>{pet.energy}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
                <div className="h-full rounded-full bg-neutral-900 dark:bg-white" style={{ width: `${pet.energy}%` }} />
              </div>
            </div>
          </div>

          {/* Care Action Pills */}
          <div className="mt-2.5 flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={handleFeed}
              className="squish-btn flex-1 rounded-full border border-neutral-200 bg-white py-1.5 text-[11px] font-bold text-neutral-800 hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
            >
              🐟 {lang === "th" ? "อาหาร" : "Feed"}
            </button>
            <button
              type="button"
              onClick={handlePet}
              className="squish-btn flex-1 rounded-full border border-neutral-200 bg-white py-1.5 text-[11px] font-bold text-neutral-800 hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
            >
              🤍 {lang === "th" ? "ลูบหัว" : "Pet"}
            </button>
            <button
              type="button"
              onClick={handleSleep}
              className="squish-btn flex-1 rounded-full border border-neutral-200 bg-white py-1.5 text-[11px] font-bold text-neutral-800 hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
            >
              {pet.sleeping ? (lang === "th" ? "☀️ ปลุก" : "☀️ Wake") : (lang === "th" ? "💤 งีบ" : "💤 Nap")}
            </button>
          </div>

          {/* EXP Bar */}
          <div className="mt-2.5 flex items-center gap-2 font-mono text-[10px] text-neutral-400">
            <span>EXP</span>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
              <div className="h-full rounded-full bg-neutral-900 dark:bg-white" style={{ width: `${expPct}%` }} />
            </div>
            <span>{pet.exp}/{expNeeded}</span>
          </div>
        </div>
      )}

      {/* Speech Bubble */}
      {(bubble || pet.sleeping) && (
        <div className="animate-fade-up mb-1 max-w-[200px] rounded-2xl border border-neutral-200/90 bg-white/95 px-3 py-1 text-[11px] font-bold text-neutral-700 shadow-sm backdrop-blur-xs dark:border-neutral-700 dark:bg-neutral-900/95 dark:text-neutral-200">
          {bubble || "Zzz... 💤"}
        </div>
      )}

      {/* 3D Floating Cat Avatar + Close Button */}
      <div className="group relative">
        {/* Close / Hide Button */}
        <button
          type="button"
          onClick={handleHide}
          title={lang === "th" ? "ซ่อนน้องแมว" : "Hide pet"}
          className="absolute -right-1 -top-1 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-500 opacity-85 shadow-sm transition hover:scale-110 hover:bg-neutral-900 hover:text-white group-hover:opacity-100 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        {/* Floating Hearts / Treats */}
        {particles.map((p, idx) => (
          <span
            key={p.id}
            style={{ left: `${25 + (idx % 3) * 20}%` }}
            className={`pointer-events-none absolute -top-2 z-20 text-base ${
              p.kind === "treat" ? "animate-treat" : "animate-heart-float"
            }`}
          >
            {p.emoji}
          </span>
        ))}

        {/* Real 3D WebGL Floating Kitten (no boxy background!) */}
        <button
          type="button"
          onClick={() => setPanelOpen((o) => !o)}
          title={lang === "th" ? "คลิกเพื่อดูแลน้องแมว 3D" : "Click to care for your 3D pet"}
          className="relative flex flex-col items-center cursor-pointer focus:outline-none"
        >
          <Cat3DCanvas action={actionAnim} sleeping={pet.sleeping} size={104} />
          <span className="-mt-2 rounded-full bg-neutral-900/90 px-2 py-0.5 font-mono text-[9px] font-bold text-white shadow-md dark:bg-white/95 dark:text-neutral-900">
            Lv.{pet.level}
          </span>
        </button>
      </div>
    </div>
  );
}
