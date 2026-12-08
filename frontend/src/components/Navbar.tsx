"use client";

import React from "react";
import Link from "next/link";
import { Clock, Gamepad2, Globe, Moon, Sun, Trash2, X, Download } from "lucide-react";
import { useApp } from "@/components/AppContext";
import CatJumpGame from "@/components/game/CatJumpGame";
import { formatBytes } from "@/lib/tools";

export default function Navbar() {
  const {
    lang,
    setLang,
    t,
    dark,
    toggleDark,
    arcadeOpen,
    setArcadeOpen,
    historyOpen,
    setHistoryOpen,
    history,
    clearHistory,
  } = useApp();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-neutral-200/70 bg-[#f5f5f7]/80 backdrop-blur-md dark:border-neutral-800/80 dark:bg-[#0a0a0d]/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="squish-btn group inline-flex items-center gap-2.5 rounded-full border border-neutral-200/80 bg-white py-1.5 pl-2 pr-3 shadow-xs dark:border-neutral-800 dark:bg-neutral-900"
          >
            <span className="group-hover-wiggle relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/cat-mascot.png?v=2"
                alt="ConvertCat"
                className="h-7 w-7 object-contain"
              />
            </span>
            <span className="text-sm font-extrabold tracking-tight text-neutral-900 dark:text-white">
              ConvertCat
            </span>
            <span className="rounded-full bg-neutral-900 px-2.5 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-neutral-900">
              {lang === "th" ? "ฟรี 100%" : "FREE"}
            </span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setArcadeOpen(true)}
              className="squish-btn inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.catJumpBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="squish-btn relative inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <Clock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.historyBtn}</span>
              {history.length > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-neutral-900 px-1 text-[10px] font-bold text-white dark:bg-white dark:text-neutral-900">
                  {history.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === "th" ? "en" : "th")}
              className="squish-btn inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-3 py-2 text-xs font-bold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
              title="Switch Language"
            >
              <Globe className="h-3.5 w-3.5" />
              {lang === "th" ? "TH" : "EN"}
            </button>

            <button
              type="button"
              onClick={toggleDark}
              className="squish-btn inline-flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
              title="Toggle Dark Mode"
            >
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Standalone Cat Jump Arcade Modal */}
      {arcadeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="animate-fade-up relative w-full max-w-2xl rounded-[28px] border border-neutral-200 bg-white p-5 shadow-2xl dark:border-neutral-800 dark:bg-neutral-900">
            <button
              type="button"
              onClick={() => setArcadeOpen(false)}
              className="absolute right-4 top-4 z-10 rounded-full bg-neutral-100 p-1.5 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300"
            >
              <X className="h-4 w-4" />
            </button>
            <CatJumpGame lang={lang} />
          </div>
        </div>
      )}

      {/* Recent History Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl dark:bg-neutral-900">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
              <div className="flex items-center gap-2 font-bold text-neutral-900 dark:text-white">
                <Clock className="h-4 w-4" />
                {t.historyBtn}
              </div>
              <div className="flex items-center gap-2">
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={clearHistory}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-neutral-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t.clearHistory}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {history.length === 0 ? (
                <div className="flex h-48 flex-col items-center justify-center text-center text-sm text-neutral-400">
                  <Clock className="mb-2 h-7 w-7 opacity-40" />
                  {t.noHistory}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-neutral-200/80 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-800/60"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-neutral-900 dark:text-white">
                            {item.filename}
                          </div>
                          <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                            {lang === "th" ? item.toolNameTh : item.toolNameEn}
                            {item.outputSize ? ` • ${formatBytes(item.outputSize)}` : ""}
                          </div>
                        </div>
                        {item.downloadUrl && (
                          <a
                            href={item.downloadUrl}
                            download={item.filename}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-neutral-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-neutral-700 dark:bg-white dark:text-neutral-900"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
