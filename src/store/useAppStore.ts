import { create } from "zustand";

interface AppState {
  hasCompletedOnboarding: boolean;
  theme: "monochrome" | "developer";
  autoScanOnStartup: boolean;
  confirmBeforeDelete: boolean;
  defaultSort: "size-desc" | "size-asc" | "date" | "name";

  completeOnboarding: () => void;
  resetOnboarding: () => void;
  setTheme: (theme: "monochrome" | "developer") => void;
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
  theme: persisted.theme ?? "monochrome",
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

  setTheme: (theme) => {
    set({ theme });
    persistState({ ...get(), theme });
    applyTheme(theme);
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

// Theme application
export function applyTheme(theme: "monochrome" | "developer") {
  const root = document.documentElement;
  if (theme === "developer") {
    root.style.setProperty("--color-background", "#0c0d10");
    root.style.setProperty("--color-card", "#13141a");
    root.style.setProperty("--color-border", "#252830");
    root.style.setProperty("--color-muted-fg", "#8b8fa3");
    root.style.setProperty("--color-accent", "#3b82f6");
  } else {
    root.style.setProperty("--color-background", "#0a0a0a");
    root.style.setProperty("--color-card", "#121212");
    root.style.setProperty("--color-border", "#2a2a2a");
    root.style.setProperty("--color-muted-fg", "#888888");
    root.style.setProperty("--color-accent", "#ffffff");
  }
}

// Initialize theme on load
const initialTheme = persisted.theme ?? "monochrome";
if (typeof window !== "undefined") {
  applyTheme(initialTheme);
}
