import React, { useState, useEffect } from "react";
import { useScannerStore, setupScannerListeners } from "@/store/useScannerStore";
import { Dashboard } from "@/features/dashboard/Dashboard";
import { Exclusions } from "@/features/exclusions/Exclusions";
import { Settings } from "@/features/settings/Settings";
import { formatBytes } from "@/lib/utils";
import {
  Activity,
  ShieldAlert,
  Sliders,
  Sparkles,
  HardDrive,
  Cpu,
  Info
} from "lucide-react";

type Tab = "dashboard" | "exclusions" | "settings";

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const { status, stats } = useScannerStore();

  useEffect(() => {
    setupScannerListeners();
  }, []);

  return (
    <div className="flex h-screen w-screen bg-background text-foreground overflow-hidden font-sans border border-[#1f1f29] rounded-lg">
      
      {/* Sidebar Panel */}
      <aside className="w-56 bg-[#0b0b0f] border-r border-border/80 flex flex-col justify-between flex-shrink-0 select-none">
        
        {/* Upper Brand Info */}
        <div>
          <div className="p-4 border-b border-border/50 flex items-center gap-3">
            {/* Geometric Logo */}
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-600 flex items-center justify-center shadow-glow animate-pulse-glow">
              <Cpu className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white tracking-wide">NodeSweeper</h2>
              <span className="text-3xs text-indigo-400 font-mono font-semibold uppercase tracking-widest leading-none">v0.1.0-alpha</span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1.5 mt-2">
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-semibold rounded-md transition-all select-none cursor-pointer ${
                activeTab === "dashboard"
                  ? "bg-indigo-500/10 text-indigo-400 border-l-2 border-indigo-500 font-bold"
                  : "text-muted-foreground hover:bg-[#151518] hover:text-foreground border-l-2 border-transparent"
              }`}
            >
              <Activity className="w-4 h-4" />
              Scan Dashboard
              {status === "scanning" && (
                <span className="ml-auto w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
              )}
            </button>

            <button
              onClick={() => setActiveTab("exclusions")}
              className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-semibold rounded-md transition-all select-none cursor-pointer ${
                activeTab === "exclusions"
                  ? "bg-indigo-500/10 text-indigo-400 border-l-2 border-indigo-500 font-bold"
                  : "text-muted-foreground hover:bg-[#151518] hover:text-foreground border-l-2 border-transparent"
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              Exclusion Rules
            </button>

            <button
              onClick={() => setActiveTab("settings")}
              className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-semibold rounded-md transition-all select-none cursor-pointer ${
                activeTab === "settings"
                  ? "bg-indigo-500/10 text-indigo-400 border-l-2 border-indigo-500 font-bold"
                  : "text-muted-foreground hover:bg-[#151518] hover:text-foreground border-l-2 border-transparent"
              }`}
            >
              <Sliders className="w-4 h-4" />
              Preferences
            </button>
          </nav>
        </div>

        {/* Sidebar Footer Info */}
        <div className="p-3 border-t border-border/40 bg-[#08080a]/50 text-2xs space-y-3">
          {stats.spaceCleaned > 0 && (
            <div className="flex flex-col gap-1 p-2 rounded-md bg-emerald-500/5 border border-emerald-500/10 text-emerald-400">
              <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-3xs">
                <HardDrive className="w-3.5 h-3.5" /> Sweeper Active
              </div>
              <p className="text-3xs text-muted-foreground leading-normal mt-0.5">
                Storage reclaimed in session:
              </p>
              <span className="font-mono text-xs font-bold text-emerald-300">
                {formatBytes(stats.spaceCleaned)}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between text-muted-foreground/60">
            <span className="flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-indigo-400" /> Powered by Tauri
            </span>
            <a
              href="https://github.com"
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
      <main className="flex-1 bg-[#09090d] flex flex-col h-full overflow-hidden">
        
        {/* Top Mini status info bar (VSCode-like top bar) */}
        <header className="h-10 border-b border-border/80 flex items-center justify-between px-6 bg-[#0b0b0f] select-none">
          <div className="flex items-center gap-2 text-2xs font-semibold text-muted-foreground">
            <span>Workspace</span>
            <span className="text-border">/</span>
            <span className="text-[#a1a1aa] font-mono select-text">c:\Dell Files\misc\NodeSweeper</span>
          </div>

          <div className="flex items-center gap-4 text-2xs">
            <span className="text-muted-foreground flex items-center gap-1">
              <span className={`w-1.5 h-1.5 rounded-full ${
                status === "scanning" ? "bg-indigo-500 animate-pulse" :
                status === "cleaning" ? "bg-red-500 animate-pulse" : "bg-emerald-500"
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
        <footer className="h-6 border-t border-border/85 bg-[#09090c] px-4 flex items-center justify-between text-3xs text-muted-foreground/60 select-none font-mono">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 text-indigo-400">
              <Info className="w-2.5 h-2.5" /> Safe Mode
            </span>
            <span>|</span>
            <span>Target OS: Windows x64</span>
          </div>
          <div>
            <span>UTC 2026-05-21</span>
          </div>
        </footer>
      </main>
      
    </div>
  );
};

export default App;
