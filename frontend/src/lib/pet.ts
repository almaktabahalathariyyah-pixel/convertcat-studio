export interface PetState {
  level: number;
  exp: number;
  hunger: number; // 0-100
  happiness: number; // 0-100
  energy: number; // 0-100
  sleeping: boolean;
  lastUpdated: number;
}

const PET_KEY = "convertcat_tamagotchi_v1";

export const DEFAULT_PET: PetState = {
  level: 1,
  exp: 10,
  hunger: 82,
  happiness: 88,
  energy: 90,
  sleeping: false,
  lastUpdated: Date.now(),
};

export function expForNextLevel(level: number): number {
  return level * 50;
}

export function getPetTitle(level: number, lang: "th" | "en"): string {
  if (lang === "en") {
    if (level >= 10) return "Grandmaster Doc Cat";
    if (level >= 6) return "Pro Studio Cat";
    if (level >= 3) return "Office Assistant Cat";
    return "Apprentice Kitten";
  }
  if (level >= 10) return "ปรมาจารย์แมวเอกสาร";
  if (level >= 6) return "แมวโปรสตูดิโอ";
  if (level >= 3) return "แมวผู้ช่วยออฟฟิศ";
  return "ลูกแมวฝึกหัด";
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function loadPetState(): PetState {
  if (typeof window === "undefined") return DEFAULT_PET;
  try {
    const raw = localStorage.getItem(PET_KEY);
    if (!raw) return DEFAULT_PET;
    const saved: PetState = { ...DEFAULT_PET, ...JSON.parse(raw) };
    // Gentle real-time decay/recovery based on elapsed minutes
    const elapsedMins = Math.max(0, (Date.now() - saved.lastUpdated) / 60000);
    if (elapsedMins > 1) {
      saved.hunger = clamp(saved.hunger - elapsedMins * 0.25);
      saved.happiness = clamp(saved.happiness - elapsedMins * 0.15);
      saved.energy = saved.sleeping
        ? clamp(saved.energy + elapsedMins * 1.2)
        : clamp(saved.energy - elapsedMins * 0.12);
      saved.lastUpdated = Date.now();
    }
    return saved;
  } catch {
    return DEFAULT_PET;
  }
}

export function savePetState(state: PetState): PetState {
  const next = { ...state, lastUpdated: Date.now() };
  if (typeof window !== "undefined") {
    localStorage.setItem(PET_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("convertcat:pet-updated", { detail: next }));
  }
  return next;
}

export function addPetExp(state: PetState, amount: number): { next: PetState; leveledUp: boolean } {
  let exp = state.exp + amount;
  let level = state.level;
  let leveledUp = false;
  while (exp >= expForNextLevel(level)) {
    exp -= expForNextLevel(level);
    level += 1;
    leveledUp = true;
  }
  return {
    next: savePetState({ ...state, level, exp }),
    leveledUp,
  };
}

export function feedPet(state: PetState): { next: PetState; leveledUp: boolean } {
  const updated: PetState = {
    ...state,
    sleeping: false,
    hunger: clamp(state.hunger + 22),
    happiness: clamp(state.happiness + 8),
    energy: clamp(state.energy + 5),
  };
  return addPetExp(updated, 8);
}

export function petCatAction(state: PetState): { next: PetState; leveledUp: boolean } {
  const updated: PetState = {
    ...state,
    sleeping: false,
    happiness: clamp(state.happiness + 14),
    energy: clamp(state.energy - 2),
  };
  return addPetExp(updated, 5);
}

export function togglePetSleep(state: PetState): PetState {
  const sleeping = !state.sleeping;
  return savePetState({
    ...state,
    sleeping,
    energy: sleeping ? clamp(state.energy + 18) : state.energy,
  });
}

export function rewardPetForConversion(): void {
  if (typeof window === "undefined") return;
  const current = loadPetState();
  const updated: PetState = {
    ...current,
    sleeping: false,
    happiness: clamp(current.happiness + 15),
    energy: clamp(current.energy - 4),
  };
  addPetExp(updated, 15);
}
