import { create } from "zustand";

interface AppState {
  hasCompletedOnboarding: boolean;
  autoScanOnStartup: boolean;
  confirmBeforeDelete: boolean;
  defaultSort: "size-desc" | "size-asc" | "date" | "name";

  completeOnboarding: () => void;
  resetOnboarding: () => void;
  setAutoScanOnStartup: (val: boolean) => void;
  setConfirmBeforeDelete: (val: boolean) => void;
  setDefaultSort: (sort: "size-desc" | "size-asc" | "date" | "name") => void;
}

const STORAGE_KEY = "nodesweeper-app-state";

function loadPersistedState(): Partial<AppState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {};
}

function persistState(state: Partial<AppState>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

const persisted = loadPersistedState();

export const useAppStore = create<AppState>((set, get) => ({
  hasCompletedOnboarding: persisted.hasCompletedOnboarding ?? false,
  autoScanOnStartup: persisted.autoScanOnStartup ?? false,
  confirmBeforeDelete: persisted.confirmBeforeDelete ?? true,
  defaultSort: persisted.defaultSort ?? "size-desc",

  completeOnboarding: () => {
    set({ hasCompletedOnboarding: true });
    persistState({ ...get(), hasCompletedOnboarding: true });
  },

  resetOnboarding: () => {
    set({ hasCompletedOnboarding: false });
    persistState({ ...get(), hasCompletedOnboarding: false });
  },

  setAutoScanOnStartup: (val) => {
    set({ autoScanOnStartup: val });
    persistState({ ...get(), autoScanOnStartup: val });
  },

  setConfirmBeforeDelete: (val) => {
    set({ confirmBeforeDelete: val });
    persistState({ ...get(), confirmBeforeDelete: val });
  },

  setDefaultSort: (sort) => {
    set({ defaultSort: sort });
    persistState({ ...get(), defaultSort: sort });
  },
}));
