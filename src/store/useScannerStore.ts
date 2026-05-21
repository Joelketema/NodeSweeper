import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

const isTauri = () => typeof window !== "undefined" && (window as any).__TAURI_INTERNALS__ !== undefined;

export interface ScannedItem {
  id: string;
  path: string;
  projectName: string;
  size: number | null; // in bytes (can be null for loading placeholders)
  fileCount: number | null; // (can be null for loading placeholders)
  lastModified: string | null;
  checked: boolean;
  deleted: boolean;
}

export interface ScanStats {
  totalFoldersScanned: number;
  spaceReclaimable: number; // Sum of checked items
  spaceCleaned: number;
  elapsedTime: number; // in ms
}

export interface ScanSettings {
  dryRun: boolean;
  moveToRecycleBin: boolean;
  searchRoots: string[];
}

export type ScanStatus = "idle" | "scanning" | "paused" | "completed" | "cleaning";
export type DeleteStatus = "idle" | "confirming" | "deleting" | "completed" | "cancelled" | "failed";

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "info" | "warning";
  message: string;
}

interface ScannerState {
  status: ScanStatus;
  items: ScannedItem[];
  exclusions: string[];
  stats: ScanStats;
  settings: ScanSettings;
  logs: string[];
  
  // Deletion and Toasts state
  deleteStatus: DeleteStatus;
  deleteProgress: { currentPath: string; deletedCount: number; totalCount: number; progressPercent?: number } | null;
  failedPaths: string[];
  toasts: ToastMessage[];

  // Scanned Roots Persistence
  lastScannedAt: Record<string, string>;
  currentScanTargets: string[];

  // Actions
  startScan: (specificRoots?: string[]) => void;
  pauseScan: () => void;
  stopScan: () => void;
  resetScan: () => void;
  toggleItem: (id: string) => void;
  toggleAllItems: (checked: boolean) => void;
  deleteSelected: () => Promise<void>;
  addExclusion: (path: string) => void;
  removeExclusion: (path: string) => void;
  updateSettings: (settings: Partial<ScanSettings>) => void;
  clearLogs: () => void;

  // Deletion Actions
  triggerSweepConfirm: () => void;
  startDeletion: (specificPaths?: string[]) => Promise<void>;
  cancelDeletion: () => Promise<void>;
  resetDeletion: () => void;
  addToast: (message: string, type?: ToastMessage["type"]) => void;
  removeToast: (id: string) => void;

  // Persistence Actions
  loadSearchRoots: () => Promise<void>;
  addSearchRoot: (path: string) => Promise<void>;
  removeSearchRoot: (path: string) => Promise<void>;
  loadLastScannedAt: () => Promise<void>;
  openInExplorer: (path: string) => Promise<void>;

  // Tauri Event Bridge updates (single updates)
  addScannedItem: (item: ScannedItem) => void;
  enrichScannedItem: (payload: {
    id: string;
    path: string;
    size: number;
    fileCount: number;
    lastModified: string;
  }) => void;
  
  // Tauri Event Bridge updates (batch updates)
  addScannedItemsBatch: (items: ScannedItem[]) => void;
  enrichScannedItemsBatch: (payloads: {
    id: string;
    path: string;
    size: number;
    fileCount: number;
    lastModified: string;
  }[]) => void;

  updateScanProgress: (
    totalFoldersScanned: number,
    spaceReclaimable: number,
    elapsedTimeMs: number,
    currentScanningPath: string
  ) => void;
  finishScan: (status: string) => void;

  // Deletion Bridges
  updateDeleteProgress: (
    currentPath: string,
    deletedCount: number,
    totalCount: number,
    success: boolean,
    errorMessage?: string,
    progressPercent?: number
  ) => void;
  finishDeletion: (status: string, failedPaths: string[], errorMessage?: string) => void;
}

export const useScannerStore = create<ScannerState>((set, get) => ({
  status: "idle",
  items: [],
  exclusions: [
    "C:\\Windows",
    "C:\\Program Files",
    "C:\\Program Files (x86)"
  ],
  stats: {
    totalFoldersScanned: 0,
    spaceReclaimable: 0,
    spaceCleaned: 0,
    elapsedTime: 0,
  },
  settings: {
    dryRun: false,
    moveToRecycleBin: true,
    searchRoots: [],
  },
  logs: [],

  // Scanned Roots Persistence
  lastScannedAt: {},
  currentScanTargets: [],

  // Deletion and Toasts default state
  deleteStatus: "idle",
  deleteProgress: null,
  failedPaths: [],
  toasts: [],

  clearLogs: () => set({ logs: [] }),

  // Toast System
  addToast: (message: string, type: ToastMessage["type"] = "info") => {
    const id = Math.random().toString(36).substring(2, 9);
    set((state) => ({
      toasts: [...state.toasts, { id, type, message }],
    }));
    setTimeout(() => get().removeToast(id), 5000);
  },

  removeToast: (id: string) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },

  // Deletion Trigger Flow
  triggerSweepConfirm: () => {
    const selectedCount = get().items.filter((item) => item.checked && !item.deleted).length;
    if (selectedCount === 0) {
      get().addToast("No directories selected for sweeping.", "warning");
      return;
    }
    set({ deleteStatus: "confirming" });
  },

  resetDeletion: () => {
    set({
      deleteStatus: "idle",
      deleteProgress: null,
      failedPaths: [],
    });
  },

  startDeletion: async (specificPaths?: string[]) => {
    const { settings, items } = get();
    
    // Pick specific list (e.g. for retry) or default to checked un-deleted items
    const targetPaths = specificPaths || items
      .filter((item) => item.checked && !item.deleted)
      .map((item) => item.path);

    if (targetPaths.length === 0) return;

    set({
      deleteStatus: "deleting",
      deleteProgress: { currentPath: "Initializing sweeper...", deletedCount: 0, totalCount: targetPaths.length },
      failedPaths: [],
    });

    get().addToast(`Sweep sequence initiated for ${targetPaths.length} locations...`, "info");

    if (isTauri()) {
      try {
        await invoke("start_deletion", {
          paths: targetPaths,
          dryRun: settings.dryRun,
          moveToRecycleBin: settings.moveToRecycleBin,
        });
      } catch (err) {
        get().addToast(`Failed to trigger sweeping backend: ${err}`, "error");
        set({ deleteStatus: "failed" });
      }
      return;
    }

    // standard web browser environment fallback: log warning and finish immediately
    get().addToast("Native sweeping/scanning operations require a compiled Tauri desktop build.", "warning");
    set({
      deleteStatus: "idle",
      deleteProgress: null,
      failedPaths: [],
    });
  },

  cancelDeletion: async () => {
    get().addToast("Halting sweeper safely...", "warning");
    
    if (isTauri()) {
      try {
        await invoke("cancel_deletion");
      } catch (err) {
        console.error("Failed to cancel deletion on backend:", err);
      }
      return;
    }

    // fallback cancel
    set({ deleteStatus: "idle" });
    get().addToast("Operation cancelled. Sweeping requires a compiled Tauri desktop build.", "warning");
  },

  updateDeleteProgress: (currentPath, deletedCount, totalCount, success, errorMessage, progressPercent) => {
    set((state) => {
      const nextLogs = [...state.logs];

      if (!success) {
        // Trigger a notification warning
        get().addToast(`Access Denied: ${currentPath.split(/[\\/]/).pop()}`, "warning");
        nextLogs.push(`[ERROR] Permission denied on folder: ${currentPath}. Details: ${errorMessage}`);
        
        return {
          failedPaths: [...state.failedPaths, currentPath],
          deleteProgress: { currentPath, deletedCount, totalCount, progressPercent },
          logs: nextLogs,
        };
      }

      // Handle successful folder removal
      const targetItem = state.items.find((item) => item.path === currentPath);
      const reclaimedBytes = state.settings.dryRun ? 0 : (targetItem?.size ?? 0);

      const nextItems = state.items.map((item) =>
        item.path === currentPath
          ? { ...item, deleted: true, checked: false }
          : item
      );

      const computedCleaned = state.stats.spaceCleaned + reclaimedBytes;
      const computedReclaimable = nextItems
        .filter((i) => i.checked && !i.deleted)
        .reduce((acc, curr) => acc + (curr.size ?? 0), 0);

      nextLogs.push(
        state.settings.dryRun
          ? `[DRY-RUN] Simulated safe deletion on: ${currentPath} (freed ${((targetItem?.size ?? 0) / (1024 * 1024)).toFixed(1)} MB)`
          : `[DELETING] safe swept node_modules in: ${currentPath} (freed ${((targetItem?.size ?? 0) / (1024 * 1024)).toFixed(1)} MB)`
      );

      if (nextLogs.length > 300) nextLogs.shift();

      return {
        items: nextItems,
        stats: {
          ...state.stats,
          spaceCleaned: computedCleaned,
          spaceReclaimable: computedReclaimable,
        },
        deleteProgress: { currentPath, deletedCount, totalCount, progressPercent },
        logs: nextLogs,
      };
    });
  },

  finishDeletion: (status, failedPaths, errorMessage) => {
    set((state) => {
      const nextLogs = [...state.logs];
      if (errorMessage) {
        nextLogs.push(`[ERROR] Sweep completed with error: ${errorMessage}`);
      }
      const summary = failedPaths.length > 0
        ? `[WARNING] Sweep session finished with errors. Cleaned ${failedPaths.length} locks/errors.`
        : status === "cancelled"
        ? `[SYSTEM] Safe sweeper execution aborted by user.`
        : `[SUCCESS] Sweeper finalized. All selected targets wiped cleanly.`;

      nextLogs.push(summary);

      if (failedPaths.length > 0) {
        get().addToast(`Sweep finished. ${failedPaths.length} locks encountered.`, "warning");
      } else if (status === "cancelled") {
        get().addToast("Sweep sequence halted.", "info");
      } else {
        get().addToast("Safe Sweep completed successfully!", "success");
      }

      return {
        deleteStatus: failedPaths.length > 0 ? "failed" : (status as DeleteStatus),
        failedPaths,
        deleteProgress: null,
        logs: nextLogs,
      };
    });
  },

  // Tauri Event Bridge implementation
  addScannedItem: (item: ScannedItem) => {
    set((state) => {
      if (state.items.some((i) => i.path === item.path)) return state;
      const nextItems = [...state.items, item];
      const nextReclaimable = nextItems
        .filter((i) => i.checked && !i.deleted)
        .reduce((acc, curr) => acc + (curr.size ?? 0), 0);

      return {
        items: nextItems,
        stats: {
          ...state.stats,
          spaceReclaimable: nextReclaimable,
        },
        logs: [
          ...state.logs,
          `[FOUND] node_modules detected in: ${item.path} (Analyzing size...)`
        ],
      };
    });
  },

  addScannedItemsBatch: (newItems: ScannedItem[]) => {
    set((state) => {
      const uniqueNewItems = newItems.filter(
        (item) => !state.items.some((i) => i.path === item.path)
      );
      if (uniqueNewItems.length === 0) return state;

      const nextItems = [...state.items, ...uniqueNewItems];
      const nextReclaimable = nextItems
        .filter((i) => i.checked && !i.deleted)
        .reduce((acc, curr) => acc + (curr.size ?? 0), 0);

      const foundLogs = uniqueNewItems.map(
        (item) => `[FOUND] node_modules detected in: ${item.path} (Analyzing size...)`
      );
      
      const nextLogs = [...state.logs, ...foundLogs];
      if (nextLogs.length > 300) {
        nextLogs.splice(0, nextLogs.length - 300);
      }

      return {
        items: nextItems,
        stats: {
          ...state.stats,
          spaceReclaimable: nextReclaimable,
        },
        logs: nextLogs,
      };
    });
  },

  enrichScannedItem: (payload: {
    id: string;
    path: string;
    size: number;
    fileCount: number;
    lastModified: string;
  }) => {
    set((state) => {
      const nextItems = state.items.map((item) =>
        item.id === payload.id
          ? {
              ...item,
              size: payload.size,
              fileCount: payload.fileCount,
              lastModified: payload.lastModified,
            }
          : item
      );
      const nextReclaimable = nextItems
        .filter((i) => i.checked && !i.deleted)
        .reduce((acc, curr) => acc + (curr.size ?? 0), 0);

      const nextLogs = [
        ...state.logs,
        `[FOUND] Size calculated for ${payload.path}: ${(payload.size / (1024 * 1024)).toFixed(1)} MB (${payload.fileCount} files)`
      ];
      if (nextLogs.length > 300) {
        nextLogs.shift();
      }

      return {
        items: nextItems,
        stats: {
          ...state.stats,
          spaceReclaimable: nextReclaimable,
        },
        logs: nextLogs,
      };
    });
  },

  enrichScannedItemsBatch: (payloads: {
    id: string;
    path: string;
    size: number;
    fileCount: number;
    lastModified: string;
  }[]) => {
    set((state) => {
      const payloadMap = new Map(payloads.map((p) => [p.id, p]));
      
      const nextItems = state.items.map((item) => {
        const payload = payloadMap.get(item.id);
        if (payload) {
          return {
            ...item,
            size: payload.size,
            fileCount: payload.fileCount,
            lastModified: payload.lastModified,
          };
        }
        return item;
      });

      const nextReclaimable = nextItems
        .filter((i) => i.checked && !i.deleted)
        .reduce((acc, curr) => acc + (curr.size ?? 0), 0);

      const enrichLogs = payloads.map(
        (payload) =>
          `[FOUND] Size calculated for ${payload.path}: ${(payload.size / (1024 * 1024)).toFixed(1)} MB (${payload.fileCount} files)`
      );

      const nextLogs = [...state.logs, ...enrichLogs];
      if (nextLogs.length > 300) {
        nextLogs.splice(0, nextLogs.length - 300);
      }

      return {
        items: nextItems,
        stats: {
          ...state.stats,
          spaceReclaimable: nextReclaimable,
        },
        logs: nextLogs,
      };
    });
  },

  updateScanProgress: (
    totalFoldersScanned: number,
    spaceReclaimable: number,
    elapsedTimeMs: number,
    currentScanningPath: string
  ) => {
    set((state) => {
      const nextLogs = [...state.logs];
      if (currentScanningPath && currentScanningPath !== "Scan complete.") {
        nextLogs.push(`[SCANNING] Directory: ${currentScanningPath}`);
      }
      
      // Prevent logs from overflowing memory
      if (nextLogs.length > 300) {
        nextLogs.shift();
      }

      return {
        stats: {
          ...state.stats,
          totalFoldersScanned,
          spaceReclaimable,
          elapsedTime: elapsedTimeMs,
        },
        logs: nextLogs,
      };
    });
  },

  finishScan: (status: string) => {
    set((state) => {
      const finalReclaimable = state.items
        .filter((i) => i.checked && !i.deleted)
        .reduce((acc, curr) => acc + (curr.size ?? 0), 0);

      let summary = "";
      let nextLastScanned = { ...state.lastScannedAt };

      if (status === "completed") {
        summary = `[SUCCESS] Filesystem indexing completed. Scanned ${state.stats.totalFoldersScanned} folders. Found ${state.items.length} node_modules directories.`;
        const now = new Date().toISOString();
        state.currentScanTargets.forEach((target) => {
          nextLastScanned[target] = now;
        });

        if (isTauri()) {
          invoke("save_last_scanned_at", { lastScannedAt: nextLastScanned }).catch((err) => {
            console.error("Failed to save last scanned timestamps:", err);
          });
        }
      } else if (status === "cancelled") {
        summary = `[SYSTEM] Filesystem indexing aborted by developer request.`;
      }

      return {
        status: status === "completed" ? "completed" : "idle",
        stats: {
          ...state.stats,
          spaceReclaimable: finalReclaimable,
        },
        logs: [...state.logs, summary],
        lastScannedAt: nextLastScanned,
      };
    });
  },

  loadSearchRoots: async () => {
    if (isTauri()) {
      try {
        const roots = await invoke<string[]>("load_search_roots");
        if (roots && roots.length > 0) {
          set((state) => ({
            settings: {
              ...state.settings,
              searchRoots: roots,
            },
          }));
        }
      } catch (err) {
        console.error("Failed to load search roots from native config:", err);
      }
    }
  },

  addSearchRoot: async (path: string) => {
    if (!path) return;
    const { settings } = get();
    if (settings.searchRoots.includes(path)) return;
    const nextRoots = [...settings.searchRoots, path];
    set((state) => ({
      settings: {
        ...state.settings,
        searchRoots: nextRoots,
      },
      logs: [...state.logs, `[SYSTEM] Added search root: ${path}`],
    }));

    if (isTauri()) {
      try {
        await invoke("save_search_roots", { roots: nextRoots });
      } catch (err) {
        console.error("Failed to persist added search root:", err);
      }
    }
  },

  removeSearchRoot: async (path: string) => {
    const { settings } = get();
    const nextRoots = settings.searchRoots.filter((r) => r !== path);
    set((state) => ({
      settings: {
        ...state.settings,
        searchRoots: nextRoots,
      },
      logs: [...state.logs, `[SYSTEM] Removed search root: ${path}`],
    }));

    if (isTauri()) {
      try {
        await invoke("save_search_roots", { roots: nextRoots });
      } catch (err) {
        console.error("Failed to persist removed search root:", err);
      }
    }
  },

  startScan: (specificRoots?: string[]) => {
    // 1. Hook up to native Tauri backend if running inside Tauri
    if (isTauri()) {
      const { settings, exclusions } = get();
      const targets = specificRoots || settings.searchRoots;
      
      set({
        status: "scanning",
        items: [],
        currentScanTargets: targets,
        stats: {
          totalFoldersScanned: 0,
          spaceReclaimable: 0,
          spaceCleaned: get().stats.spaceCleaned, // Maintain session-cleaned log
          elapsedTime: 0,
        },
        logs: [
          "[SYSTEM] Initializing high-performance filesystem scan...",
          `[SYSTEM] Targets: ${targets.join(", ")}`,
          `[SYSTEM] Exclusions: ${exclusions.join(", ")}`
        ],
      });

      invoke("start_scan", {
        searchRoots: targets,
        exclusions: exclusions,
      }).catch((err) => {
        set((state) => ({
          status: "idle",
          logs: [...state.logs, `[ERROR] Failed to execute scan: ${err}`],
        }));
      });
      return;
    }

    // 2. Browser fallback: Log warning and reset status
    get().addToast("Native scanning operations require a compiled Tauri desktop build.", "warning");
    set({
      status: "idle",
      logs: [
        ...get().logs,
        "[SYSTEM] Scanning is only supported inside a compiled Tauri desktop build."
      ],
    });
  },

  pauseScan: () => {
    if (isTauri()) {
      invoke("cancel_scan").catch((err) => {
        console.error("Failed to cancel scan:", err);
      });
      return;
    }

    set({
      status: "paused",
      logs: [...get().logs, "[SYSTEM] Scanning execution paused."],
    });
  },

  stopScan: () => {
    if (isTauri()) {
      invoke("cancel_scan").catch((err) => {
        console.error("Failed to cancel scan:", err);
      });
      return;
    }

    set({
      status: "idle",
      logs: [...get().logs, "[SYSTEM] Scanning execution aborted. Store cleared."],
    });
  },

  resetScan: () => {
    if (isTauri()) {
      invoke("cancel_scan").catch((err) => {
        console.error("Failed to cancel scan:", err);
      });
      set({
        status: "idle",
        items: [],
        stats: {
          totalFoldersScanned: 0,
          spaceReclaimable: 0,
          spaceCleaned: 0,
          elapsedTime: 0,
        },
        logs: ["[SYSTEM] Scanner state hard reset complete."],
      });
      return;
    }

    set({
      status: "idle",
      items: [],
      stats: {
        totalFoldersScanned: 0,
        spaceReclaimable: 0,
        spaceCleaned: 0,
        elapsedTime: 0,
      },
      logs: ["[SYSTEM] Scanner state hard reset complete."],
    });
  },

  toggleItem: (id: string) => {
    set((state) => {
      const nextItems = state.items.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      );
      const nextReclaimable = nextItems
        .filter((i) => i.checked && !i.deleted)
        .reduce((acc, curr) => acc + (curr.size ?? 0), 0);

      return {
        items: nextItems,
        stats: {
          ...state.stats,
          spaceReclaimable: nextReclaimable,
        },
      };
    });
  },

  toggleAllItems: (checked: boolean) => {
    set((state) => {
      const nextItems = state.items.map((item) =>
        item.deleted ? item : { ...item, checked }
      );
      const nextReclaimable = nextItems
        .filter((i) => i.checked && !i.deleted)
        .reduce((acc, curr) => acc + (curr.size ?? 0), 0);

      return {
        items: nextItems,
        stats: {
          ...state.stats,
          spaceReclaimable: nextReclaimable,
        },
      };
    });
  },

  // Legacy deleteSelected calls now map directly into confirmation triggers!
  deleteSelected: async () => {
    get().triggerSweepConfirm();
  },

  addExclusion: (path: string) => {
    if (!path) return;
    set((state) => {
      if (state.exclusions.includes(path)) return state;
      return {
        exclusions: [...state.exclusions, path],
        logs: [...state.logs, `[SYSTEM] Added exclusion path: ${path}`],
      };
    });
  },

  removeExclusion: (path: string) => {
    set((state) => ({
      exclusions: state.exclusions.filter((e) => e !== path),
      logs: [...state.logs, `[SYSTEM] Removed exclusion path: ${path}`],
    }));
  },

  updateSettings: (newSettings: Partial<ScanSettings>) => {
    set((state) => ({
      settings: {
        ...state.settings,
        ...newSettings,
      },
    }));
  },

  loadLastScannedAt: async () => {
    if (isTauri()) {
      try {
        const lastScanned = await invoke<Record<string, string>>("load_last_scanned_at");
        if (lastScanned) {
          set({ lastScannedAt: lastScanned });
        }
      } catch (err) {
        console.error("Failed to load last scanned timestamps:", err);
      }
    }
  },

  openInExplorer: async (path: string) => {
    if (isTauri()) {
      try {
        await invoke("open_in_explorer", { path });
      } catch (err) {
        console.error("Failed to open path in explorer:", err);
      }
    } else {
      console.log("Mock open in explorer for path:", path);
    }
  },
}));

// Set up Global Tauri Event Listeners
export const setupScannerListeners = async () => {
  // Always load persisted search roots and last scanned timestamps when scanner listeners are setup
  await useScannerStore.getState().loadSearchRoots();
  await useScannerStore.getState().loadLastScannedAt();

  if (!isTauri()) return;

  try {
    // Listen for 'scan_matches_batch' event
    await listen<ScannedItem[]>("scan_matches_batch", (event) => {
      useScannerStore.getState().addScannedItemsBatch(event.payload);
    });

    // Listen for 'scan_enrich_batch' event
    await listen<any[]>("scan_enrich_batch", (event) => {
      useScannerStore.getState().enrichScannedItemsBatch(event.payload);
    });

    // Listen for 'scan_progress' event
    await listen<any>("scan_progress", (event) => {
      const { totalFoldersScanned, spaceReclaimable, elapsedTimeMs, currentScanningPath } = event.payload;
      useScannerStore.getState().updateScanProgress(
        totalFoldersScanned,
        spaceReclaimable,
        elapsedTimeMs,
        currentScanningPath
      );
    });

    // Listen for 'scan_finished' event
    await listen<any>("scan_finished", (event) => {
      const { status } = event.payload;
      useScannerStore.getState().finishScan(status);
    });

    // Listen for Deletion Event Bridges
    await listen<any>("delete_progress", (event) => {
      const { currentPath, deletedCount, totalCount, success, errorMessage, progressPercent } = event.payload;
      useScannerStore.getState().updateDeleteProgress(
        currentPath,
        deletedCount,
        totalCount,
        success,
        errorMessage,
        progressPercent
      );
    });

    await listen<any>("delete_finished", (event) => {
      const { status, failedPaths, errorMessage } = event.payload;
      useScannerStore.getState().finishDeletion(
        status,
        failedPaths,
        errorMessage
      );
    });
  } catch (err) {
    console.error("Failed to establish Tauri event listeners:", err);
  }
};
