"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { Lang, UI_TEXT } from "@/lib/i18n";
import { fetchHealth } from "@/lib/api";
import {
  addHistoryItem,
  clearHistoryStorage,
  HistoryItem,
  loadHistory,
} from "@/lib/history";

interface AppContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (typeof UI_TEXT)[Lang];
  dark: boolean;
  toggleDark: () => void;
  arcadeOpen: boolean;
  setArcadeOpen: (open: boolean) => void;
  historyOpen: boolean;
  setHistoryOpen: (open: boolean) => void;
  history: HistoryItem[];
  pushHistory: (item: HistoryItem) => void;
  clearHistory: () => void;
  pendingFile: File | null;
  setPendingFile: (f: File | null) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("th");
  const [dark, setDark] = useState(false);
  const [arcadeOpen, setArcadeOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  useEffect(() => {
    const savedLang = localStorage.getItem("convertcat_lang") as Lang | null;
    if (savedLang === "th" || savedLang === "en") setLangState(savedLang);

    const savedDark = localStorage.getItem("convertcat_dark");
    const isDark =
      savedDark === "1" ||
      (savedDark === null &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);

    setHistory(loadHistory());
    // Silently wake up Render Free backend while the user browses
    fetchHealth().catch(() => {});
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("convertcat_lang", l);
  };

  const toggleDark = () => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("convertcat_dark", next ? "1" : "0");
      return next;
    });
  };

  const pushHistory = (item: HistoryItem) => {
    setHistory(addHistoryItem(item));
  };

  const clearHistory = () => {
    clearHistoryStorage();
    setHistory([]);
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t: UI_TEXT[lang],
        dark,
        toggleDark,
        arcadeOpen,
        setArcadeOpen,
        historyOpen,
        setHistoryOpen,
        history,
        pushHistory,
        clearHistory,
        pendingFile,
        setPendingFile,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
