import React, { useState, useEffect } from "react";
import { useScannerStore, setupScannerListeners } from "@/store/useScannerStore";
import { useAppStore } from "@/store/useAppStore";
import { Onboarding } from "@/features/onboarding/Onboarding";
import { Dashboard } from "@/features/dashboard/Dashboard";
import { Exclusions } from "@/features/exclusions/Exclusions";
import { Settings } from "@/features/settings/Settings";
import { formatBytes, formatRelativeTime } from "@/lib/utils";
import { SweepModal } from "@/components/ui/SweepModal";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { CommandPalette } from "@/components/ui/CommandPalette";
import {
  Activity,
  ShieldAlert,
  Sliders,
  HardDrive,
  Cpu,
  Info,
  Folder,
  Play,
  Trash2,
  Plus,
  Check,
  X
} from "lucide-react";

type Tab = "dashboard" | "exclusions" | "settings";

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const { 
    status, 
    stats, 
    settings, 
    addSearchRoot, 
    removeSearchRoot, 
    startScan,
    lastScannedAt
  } = useScannerStore();

  const { hasCompletedOnboarding } = useAppStore();
  const [isAddingLocation, setIsAddingLocation] = useState(false);
  const [newLocation, setNewLocation] = useState("");
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  const handleAddLocationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLocation.trim();
    if (trimmed) {
      await addSearchRoot(trimmed);
      setNewLocation("");
      setIsAddingLocation(false);
    }
  };

  useEffect(() => {
    setupScannerListeners();

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K -> Toggle command palette
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }

      // Ctrl+Shift+S -> Start scan
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        startScan();
      }

      // Ctrl+1 -> Dashboard, Ctrl+2 -> Exclusions, Ctrl+3 -> Settings
      if ((e.ctrlKey || e.metaKey) && e.key === "1") {
        e.preventDefault();
        setActiveTab("dashboard");
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "2") {
        e.preventDefault();
        setActiveTab("exclusions");
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "3") {
        e.preventDefault();
        setActiveTab("settings");
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [startScan]);

  if (!hasCompletedOnboarding) {
    return (
      <>
        <Onboarding />
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="flex h-screen w-screen min-w-[980px] min-h-[700px] bg-background text-foreground overflow-hidden font-sans border border-[#1f1f29] rounded-lg">
      
      {/* Sidebar Panel */}
      <aside className="w-56 bg-[#0b0b0f] border-r border-border/80 flex flex-col justify-between h-full flex-shrink-0 select-none overflow-hidden">
        
        {/* Upper Portion */}
        <div className="flex flex-col flex-1 min-h-0">
          <div className="p-4 border-b border-border/50 flex items-center gap-3 flex-shrink-0">
            {/* Geometric Logo */}
            <div className="w-8 h-8 rounded border border-[#2a2a2a] bg-[#121212] flex items-center justify-center">
              <Cpu className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white tracking-wide">NodeSweeper</h2>
              <span className="text-3xs text-muted-foreground font-mono font-semibold uppercase tracking-widest leading-none">v0.1.0-alpha</span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1.5 mt-2 flex-shrink-0">
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-semibold rounded-md transition-all select-none cursor-pointer ${
                activeTab === "dashboard"
                  ? "bg-[#121212] text-white border-l-2 border-white font-bold"
                  : "text-muted-foreground hover:bg-[#121212] hover:text-white border-l-2 border-transparent"
              }`}
            >
              <Activity className="w-4 h-4" />
              Scan Dashboard
              {status === "scanning" && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              )}
            </button>

            <button
              onClick={() => setActiveTab("exclusions")}
              className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-semibold rounded-md transition-all select-none cursor-pointer ${
                activeTab === "exclusions"
                  ? "bg-[#121212] text-white border-l-2 border-white font-bold"
                  : "text-muted-foreground hover:bg-[#121212] hover:text-white border-l-2 border-transparent"
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              Exclusion Rules
            </button>

            <button
              onClick={() => setActiveTab("settings")}
              className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-semibold rounded-md transition-all select-none cursor-pointer ${
                activeTab === "settings"
                  ? "bg-[#121212] text-white border-l-2 border-white font-bold"
                  : "text-muted-foreground hover:bg-[#121212] hover:text-white border-l-2 border-transparent"
              }`}
            >
              <Sliders className="w-4 h-4" />
              Preferences
            </button>
          </nav>

          {/* Scan Locations Sub-panel */}
          <div className="px-3 py-2 mt-2 flex-1 flex flex-col min-h-0 border-t border-border/20">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-3xs font-extrabold text-[#888888] uppercase tracking-widest font-mono">
                Scan Locations
              </span>
              <button
                onClick={() => setIsAddingLocation(!isAddingLocation)}
                className="text-muted-foreground hover:text-white p-0.5 rounded transition-all focus:outline-none"
                title="Add Scan Location"
              >
                {isAddingLocation ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
              </button>
            </div>

            {isAddingLocation && (
              <form onSubmit={handleAddLocationSubmit} className="mb-2 transition-all duration-300 ease-in-out px-1">
                <div className="flex items-center gap-1 bg-[#121212] border border-[#2a2a2a] rounded-md p-1">
                  <input
                    type="text"
                    placeholder="Path (e.g. C:\code)"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    className="w-full bg-transparent text-3xs text-foreground placeholder-muted-foreground focus:outline-none font-mono py-0.5 px-1"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="text-white hover:text-gray-300 p-0.5 focus:outline-none"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                </div>
              </form>
            )}

            {/* List of search roots */}
            <div className="flex-1 overflow-y-auto space-y-0.5 pr-0.5 font-mono text-3xs scrollbar-thin">
              {settings.searchRoots.length === 0 ? (
                <div className="text-muted-foreground/45 italic px-2 py-3 text-center select-none bg-[#09090c]/40 rounded border border-dashed border-border/10">
                  No scan targets.
                </div>
              ) : (
                settings.searchRoots.map((root) => {
                  // Get folder name or path part for clean rendering
                  const truncatedPath = root.length > 22 
                    ? `...${root.slice(-19)}` 
                    : root;

                  return (
                    <div
                      key={root}
                      className="group flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-[#121212] border border-transparent hover:border-[#2a2a2a] transition-all duration-200"
                    >
                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Folder className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                          <span 
                            className="text-muted-foreground group-hover:text-foreground transition-colors truncate select-text cursor-default font-semibold"
                            title={root}
                          >
                            {truncatedPath}
                          </span>
                        </div>
                        {lastScannedAt[root] && (
                          <span className="text-[9px] text-muted-foreground/60 pl-[18px] mt-0.5 group-hover:text-muted-foreground transition-colors">
                            Scanned {formatRelativeTime(lastScannedAt[root])}
                          </span>
                        )}
                      </div>
                      
                      {/* Action buttons shown on hover */}
                      <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 flex-shrink-0 transition-opacity">
                        <button
                          onClick={() => startScan([root])}
                          disabled={status === "scanning" || status === "cleaning"}
                          className="text-muted-foreground hover:text-white hover:bg-[#161616] p-0.5 rounded transition-all focus:outline-none disabled:opacity-30"
                          title="Scan this location"
                        >
                          <Play className="w-2.5 h-2.5 fill-current" />
                        </button>
                        <button
                          onClick={() => removeSearchRoot(root)}
                          className="text-red-500 hover:text-red-400 hover:bg-red-500/10 p-0.5 rounded transition-all focus:outline-none"
                          title="Remove location"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Sidebar Footer Info */}
        <div className="p-3 border-t border-border/40 bg-black text-2xs space-y-3">
          {stats.spaceCleaned > 0 && (
            <div className="flex flex-col gap-1 p-2 rounded-md bg-[#121212] border border-[#2a2a2a] text-white">
              <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-3xs text-muted-foreground">
                <HardDrive className="w-3.5 h-3.5" /> Sweeper Active
              </div>
              <p className="text-3xs text-[#888888] leading-normal mt-0.5">
                Storage reclaimed in session:
              </p>
              <span className="font-mono text-xs font-bold text-white">
                {formatBytes(stats.spaceCleaned)}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between text-muted-foreground/60">
            <span className="flex items-center gap-1">
              <Cpu className="w-3 h-3 text-muted-foreground" /> Eyuel Ketema + Gemini
            </span>
            <a
              href="https://github.com/joelketema"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
              aria-label="GitHub"
            >
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
                <path d="M9 18c-4.51 2-5-2-7-2" />
              </svg>
            </a>
          </div>
        </div>
      </aside>

      {/* Main Panel View Area */}
      <main className="flex-1 bg-[#0a0a0a] flex flex-col h-full overflow-hidden">
        
        {/* Top Mini status info bar (VSCode-like top bar) */}
        <header className="h-10 border-b border-border/80 flex items-center justify-between px-6 bg-black select-none">
          <div className="flex items-center gap-2 text-2xs font-semibold text-muted-foreground">
            <span>Workspace</span>
            <span className="text-border">/</span>
            <span className="text-[#a1a1aa] font-mono select-text">c:\Dell Files\misc\NodeSweeper</span>
          </div>

          <div className="flex items-center gap-4 text-2xs">
            <span className="text-muted-foreground flex items-center gap-1">
              <span className={`w-1.5 h-1.5 rounded-full ${
                status === "scanning" ? "bg-white animate-pulse" :
                status === "cleaning" ? "bg-white animate-pulse" : "bg-[#888888]"
              }`} />
              {status === "idle" && "Engine Ready"}
              {status === "scanning" && "Engine Analyzing"}
              {status === "paused" && "Engine Paused"}
              {status === "completed" && "Analysis Complete"}
              {status === "cleaning" && "Engine Sweeping"}
            </span>
          </div>
        </header>

        {/* Feature Component Render Frame */}
        <section className="flex-1 p-6 overflow-hidden">
          {activeTab === "dashboard" && <Dashboard />}
          {activeTab === "exclusions" && <Exclusions />}
          {activeTab === "settings" && <Settings />}
        </section>
        
        {/* Footer Info line */}
        <footer className="h-6 border-t border-border/85 bg-black px-4 flex items-center justify-between text-3xs text-muted-foreground/60 select-none font-mono">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 text-white">
              <Info className="w-2.5 h-2.5" /> Safe Mode
            </span>
            <span>|</span>
            <span>Target OS: Windows x64</span>
          </div>
          <div>
            <span>UTC {new Date().toISOString().split("T")[0]}</span>
          </div>
        </footer>
      </main>

      {/* Deletion Overlays */}
      <SweepModal />
      <ToastContainer />
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        setActiveTab={setActiveTab}
      />
    </div>
  );
};

export default App;
