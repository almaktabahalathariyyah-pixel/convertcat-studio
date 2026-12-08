"use client";

import React from "react";

export default function CuteBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Dreamy Pastel Orbs */}
      <div className="animate-float-slow absolute -left-24 top-12 h-80 w-80 rounded-full bg-rose-200/45 blur-3xl dark:bg-rose-900/20" />
      <div className="animate-float-reverse absolute right-[-6rem] top-28 h-96 w-96 rounded-full bg-amber-200/45 blur-3xl dark:bg-amber-900/15" />
      <div className="animate-float-slow absolute bottom-10 left-1/3 h-80 w-80 rounded-full bg-violet-200/40 blur-3xl dark:bg-indigo-900/20" />

      {/* Subtle Floating Cute Accents */}
      <span
        className="animate-float-slow absolute left-[8%] top-[22%] text-2xl opacity-25 dark:opacity-15"
        style={{ animationDelay: "0.5s" }}
      >
        🐾
      </span>
      <span
        className="animate-float-reverse absolute right-[10%] top-[34%] text-xl opacity-25 dark:opacity-15"
        style={{ animationDelay: "1.2s" }}
      >
        ✨
      </span>
      <span
        className="animate-float-slow absolute left-[14%] bottom-[20%] text-xl opacity-20 dark:opacity-10"
        style={{ animationDelay: "2s" }}
      >
        🌸
      </span>
      <span
        className="animate-float-reverse absolute right-[14%] bottom-[16%] text-2xl opacity-20 dark:opacity-10"
        style={{ animationDelay: "0.8s" }}
      >
        🐾
      </span>
    </div>
  );
}
