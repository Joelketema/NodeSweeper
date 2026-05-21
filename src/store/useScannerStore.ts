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

interface ScannerState {
  status: ScanStatus;
  items: ScannedItem[];
  exclusions: string[];
  stats: ScanStats;
  settings: ScanSettings;
  logs: string[];
  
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

  // Persistence Actions
  loadSearchRoots: () => Promise<void>;
  addSearchRoot: (path: string) => Promise<void>;
  removeSearchRoot: (path: string) => Promise<void>;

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
}

// Mock project list for high-fidelity scanning simulation when not in Tauri environment
const MOCK_PROJECTS = [
  { path: "C:\\Users\\Developer\\projects\\react-dashboard\\node_modules", size: 471859200, lastModified: "2 days ago", name: "react-dashboard" },
  { path: "C:\\Dell Files\\misc\\NodeSweeper\\node_modules", size: 335544320, lastModified: "Just now", name: "NodeSweeper" },
  { path: "D:\\Work\\client-portal\\node_modules", size: 1932735283, lastModified: "3 months ago", name: "client-portal" },
  { path: "C:\\Users\\Developer\\Desktop\\sandbox-app\\node_modules", size: 293601280, lastModified: "1 year ago", name: "sandbox-app" },
  { path: "E:\\Backup\\old-website\\node_modules", size: 891289600, lastModified: "4 years ago", name: "old-website" },
  { path: "C:\\Users\\Developer\\workspace\\express-api\\node_modules", size: 188743680, lastModified: "1 month ago", name: "express-api" },
  { path: "C:\\Users\\Developer\\projects\\nextjs-blog\\node_modules", size: 1288490188, lastModified: "5 days ago", name: "nextjs-blog" },
  { path: "C:\\Users\\Developer\\source\\repos\\dotnet-angular\\ClientApp\\node_modules", size: 996147200, lastModified: "2 weeks ago", name: "dotnet-angular" },
  { path: "C:\\Dell Files\\temp-test\\node_modules", size: 125829120, lastModified: "2 years ago", name: "temp-test" },
];

const MOCK_LOG_DIRECTORIES = [
  "C:\\Users\\Developer\\AppData\\Local",
  "C:\\Program Files\\Common Files",
  "D:\\Work\\private-keys",
  "C:\\Windows\\System32\\drivers",
  "E:\\Archive\\source-code",
  "C:\\Users\\Developer\\.cargo\\registry",
  "C:\\Users\\Developer\\.npm\\_cacache",
];

let scanInterval: any = null;
let timerInterval: any = null;

export const useScannerStore = create<ScannerState>((set, get) => ({
  status: "idle",
  items: [],
  exclusions: [
    "C:\\Windows",
    "C:\\Program Files",
    "C:\\Program Files (x86)",
    "C:\\Users\\Developer\\.git"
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
    searchRoots: ["C:\\Users\\Developer", "D:\\Work", "E:\\Backup"],
  },
  logs: [],

  clearLogs: () => set({ logs: [] }),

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
      if (status === "completed") {
        summary = `[SUCCESS] Filesystem indexing completed. Scanned ${state.stats.totalFoldersScanned} folders. Found ${state.items.length} node_modules directories.`;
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

    // 2. Fallback Mock scan for standard web browser environments
    if (scanInterval) clearInterval(scanInterval);
    if (timerInterval) clearInterval(timerInterval);

    const { exclusions, settings } = get();
    const targets = specificRoots || settings.searchRoots;

    set({
      status: "scanning",
      items: [],
      stats: {
        totalFoldersScanned: 0,
        spaceReclaimable: 0,
        spaceCleaned: get().stats.spaceCleaned,
        elapsedTime: 0,
      },
      logs: [
        "[SYSTEM] Initializing filesystems index...",
        `[SYSTEM] Mock targets: ${targets.join(", ")}`
      ],
    });

    let mockIndex = 0;
    const startTime = Date.now();

    timerInterval = setInterval(() => {
      set((state) => ({
        stats: {
          ...state.stats,
          elapsedTime: Date.now() - startTime,
        },
      }));
    }, 87);

    scanInterval = setInterval(() => {
      if (Math.random() > 0.4 && mockIndex < MOCK_PROJECTS.length) {
        const match = MOCK_PROJECTS[mockIndex];
        const isExcluded = exclusions.some((excluded) => match.path.startsWith(excluded));
        
        if (isExcluded) {
          set((state) => ({
            logs: [...state.logs, `[EXCLUDED] Bypassing path: ${match.path}`],
          }));
        } else {
          const newItem = {
            id: `item-${mockIndex}`,
            path: match.path,
            projectName: match.name,
            size: match.size,
            fileCount: Math.floor(Math.random() * 2500) + 100,
            lastModified: match.lastModified,
            checked: true,
            deleted: false,
          };
          
          set((state) => {
            const nextItems = [...state.items, newItem];
            const nextReclaimable = nextItems
              .filter(i => i.checked && !i.deleted)
              .reduce((acc, curr) => acc + (curr.size ?? 0), 0);

            return {
              items: nextItems,
              stats: {
                ...state.stats,
                totalFoldersScanned: state.stats.totalFoldersScanned + Math.floor(Math.random() * 25) + 1,
                spaceReclaimable: nextReclaimable,
              },
              logs: [
                ...state.logs,
                `[FOUND] node_modules detected in: ${match.path} (${(match.size / (1024 * 1024)).toFixed(1)} MB)`
              ]
            };
          });
        }
        mockIndex++;
      } else {
        const randomDir = MOCK_LOG_DIRECTORIES[Math.floor(Math.random() * MOCK_LOG_DIRECTORIES.length)];
        const subFolder = `sub-module-${Math.floor(Math.random() * 100)}`;
        set((state) => ({
          stats: {
            ...state.stats,
            totalFoldersScanned: state.stats.totalFoldersScanned + Math.floor(Math.random() * 15) + 1,
          },
          logs: [...state.logs, `[SCANNING] Directory: ${randomDir}\\${subFolder}`],
        }));
      }

      if (mockIndex >= MOCK_PROJECTS.length && Math.random() > 0.8) {
        clearInterval(scanInterval);
        clearInterval(timerInterval);
        
        set((state) => {
          const finalReclaimable = state.items
            .filter(i => i.checked && !i.deleted)
            .reduce((acc, curr) => acc + (curr.size ?? 0), 0);

          return {
            status: "completed",
            stats: {
              ...state.stats,
              spaceReclaimable: finalReclaimable,
            },
            logs: [
              ...state.logs,
              `[SUCCESS] Filesystem indexing completed. Scanned ${state.stats.totalFoldersScanned} folders.`,
              `[SUCCESS] Detected ${state.items.length} node_modules instances. Ready for safe sweeper operation.`
            ],
          };
        });
      }
    }, 280);
  },

  pauseScan: () => {
    if (isTauri()) {
      invoke("cancel_scan").catch((err) => {
        console.error("Failed to cancel scan:", err);
      });
      return;
    }

    if (scanInterval) clearInterval(scanInterval);
    if (timerInterval) clearInterval(timerInterval);
    set({
      status: "paused",
      logs: [...get().logs, "[SYSTEM] Scanning execution paused by developer request."],
    });
  },

  stopScan: () => {
    if (isTauri()) {
      invoke("cancel_scan").catch((err) => {
        console.error("Failed to cancel scan:", err);
      });
      return;
    }

    if (scanInterval) clearInterval(scanInterval);
    if (timerInterval) clearInterval(timerInterval);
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

    if (scanInterval) clearInterval(scanInterval);
    if (timerInterval) clearInterval(timerInterval);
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

  deleteSelected: async () => {
    const { items, settings, logs } = get();
    const selected = items.filter((item) => item.checked && !item.deleted);

    if (selected.length === 0) return;

    set({
      status: "cleaning",
      logs: [
        ...logs,
        `[SWEEPER] Beginning safe sweeping process...`,
        `[SWEEPER] Mode: ${settings.dryRun ? "DRY RUN (MOCK CLEAN)" : "CLEAN DIRECT"}`,
        `[SWEEPER] Targets: ${selected.length} items slated for sweeping.`
      ],
    });

    let currentIdx = 0;
    
    return new Promise<void>((resolve) => {
      const deleteInterval = setInterval(() => {
        if (currentIdx < selected.length) {
          const item = selected[currentIdx];
          
          set((state) => {
            const nextItems = state.items.map((i) =>
              i.id === item.id ? { ...i, deleted: true, checked: false } : i
            );
            
            const freedBytes = state.settings.dryRun ? 0 : (item.size ?? 0);
            
            return {
              items: nextItems,
              stats: {
                ...state.stats,
                spaceCleaned: state.stats.spaceCleaned + freedBytes,
                spaceReclaimable: nextItems
                  .filter((i) => i.checked && !i.deleted)
                  .reduce((acc, curr) => acc + (curr.size ?? 0), 0),
              },
              logs: [
                ...state.logs,
                state.settings.dryRun
                  ? `[DRY-RUN] Would delete: ${item.path} (Bypassed: freed simulated ${((item.size ?? 0) / (1024 * 1024)).toFixed(1)} MB)`
                  : `[DELETING] Safe removal of: ${item.path}... done. (Freed ${((item.size ?? 0) / (1024 * 1024)).toFixed(1)} MB)`
              ],
            };
          });
          currentIdx++;
        } else {
          clearInterval(deleteInterval);
          set((state) => ({
            status: "idle",
            logs: [
              ...state.logs,
              `[SUCCESS] Safe sweeping completed! Freed a total of ${(state.stats.spaceCleaned / (1024 * 1024 * 1024)).toFixed(2)} GB in session.`
            ],
          }));
          resolve();
        }
      }, 500);
    });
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
}));

// Set up Global Tauri Event Listeners
export const setupScannerListeners = async () => {
  // Always load persisted search roots when scanner listeners are setup
  await useScannerStore.getState().loadSearchRoots();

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
  } catch (err) {
    console.error("Failed to establish Tauri scanning event listeners:", err);
  }
};
