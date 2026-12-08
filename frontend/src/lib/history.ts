export interface HistoryItem {
  id: string;
  toolId: string;
  toolNameTh: string;
  toolNameEn: string;
  filename: string;
  outputSize?: number;
  createdAt: string;
  mode: "client" | "backend";
  downloadUrl?: string;
  expiresAt?: string;
}

const HISTORY_KEY = "convertcat_history_v1";
const HIGH_SCORE_KEY = "convertcat_catjump_highscore_v1";

export function loadHistory(): HistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addHistoryItem(item: HistoryItem): HistoryItem[] {
  const list = [item, ...loadHistory().filter((i) => i.id !== item.id)].slice(0, 20);
  if (typeof window !== "undefined") {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  }
  return list;
}

export function clearHistoryStorage(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(HISTORY_KEY);
  }
}

export function getCatJumpHighScore(): number {
  if (typeof window === "undefined") return 0;
  try {
    return parseInt(localStorage.getItem(HIGH_SCORE_KEY) || "0", 10) || 0;
  } catch {
    return 0;
  }
}

export function saveCatJumpHighScore(score: number): number {
  const best = Math.max(score, getCatJumpHighScore());
  if (typeof window !== "undefined") {
    localStorage.setItem(HIGH_SCORE_KEY, String(best));
  }
  return best;
}
