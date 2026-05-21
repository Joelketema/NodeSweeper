import React, { useState } from "react";
import { useScannerStore } from "@/store/useScannerStore";
import { useAppStore } from "@/store/useAppStore";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  Trash2,
  FolderOpen,
  Plus,
  Compass,
  FileQuestion,
  Settings2,
  RotateCcw,
  SlidersHorizontal
} from "lucide-react";

export const Settings: React.FC = () => {
  const { settings, updateSettings, addSearchRoot, removeSearchRoot, addToast } = useScannerStore();
  const {
    theme,
    setTheme,
    autoScanOnStartup,
    setAutoScanOnStartup,
    defaultSort,
    setDefaultSort,
    resetOnboarding
  } = useAppStore();

  const [newRoot, setNewRoot] = useState("");

  const handleToggleDryRun = () => {
    updateSettings({ dryRun: !settings.dryRun });
  };

  const handleToggleRecycle = () => {
    updateSettings({ moveToRecycleBin: !settings.moveToRecycleBin });
  };

  const handleAddRoot = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newRoot.trim();
    if (!trimmed) return;
    await addSearchRoot(trimmed);
    setNewRoot("");
  };

  const handleRemoveRoot = async (rootToRemove: string) => {
    await removeSearchRoot(rootToRemove);
  };

  return (
    <div className="flex flex-col h-full space-y-4 overflow-y-auto pr-1">
      {/* Header */}
      <div className="border-b border-border/40 pb-4">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          Application Preferences
        </h1>
        <p className="text-xs text-muted-foreground">
          Tune the sweeping engine behavior, scan scopes, and UI settings.
        </p>
      </div>

      {/* Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* Left Side: General Tweaks */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="p-4">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-white" />
                Sweeping Safety Controls
              </CardTitle>
              <CardDescription className="text-2xs">
                Fine-tune safety filters before sweeping target storage lanes.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0 space-y-4">
              {/* Dry Run Toggle */}
              <div className="flex items-start justify-between gap-4 p-2.5 rounded-md border border-border bg-secondary/10">
                <div className="space-y-0.5 max-w-[80%]">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-white">Simulation Mode (Dry Run)</span>
                    {settings.dryRun && (
                      <Badge variant="secondary" className="scale-[0.8] origin-left border border-border text-white">Active</Badge>
                    )}
                  </div>
                  <p className="text-2xs text-muted-foreground">
                    Perform a completely harmless mock cleanup. Files are not removed, but space stats and logs are simulated in real-time.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleDryRun}
                  className="flex items-center self-center transition-colors focus:outline-none"
                >
                  <div className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 border ${
                    settings.dryRun
                      ? "bg-white border-white"
                      : "bg-transparent border-[#2a2a2a]"
                  }`}>
                    <div className={`w-3.5 h-3.5 rounded-full transition-transform duration-200 ${
                      settings.dryRun
                        ? "translate-x-4 bg-black"
                        : "translate-x-0 bg-[#2a2a2a]"
                    }`} />
                  </div>
                </button>
              </div>

              {/* Recycle Bin Toggle */}
              <div className="flex items-start justify-between gap-4 p-2.5 rounded-md border border-border bg-secondary/10">
                <div className="space-y-0.5 max-w-[80%]">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-white">Move to Recycle Bin</span>
                    {settings.moveToRecycleBin && (
                      <Badge variant="secondary" className="scale-[0.8] origin-left border border-border text-white">Safe</Badge>
                    )}
                  </div>
                  <p className="text-2xs text-muted-foreground">
                    Instead of wiping files permanently from the drive, send them safely to the Recycle Bin. Allows easy recovery if needed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleRecycle}
                  className="flex items-center self-center transition-colors focus:outline-none"
                >
                  <div className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 border ${
                    settings.moveToRecycleBin
                      ? "bg-white border-white"
                      : "bg-transparent border-[#2a2a2a]"
                  }`}>
                    <div className={`w-3.5 h-3.5 rounded-full transition-transform duration-200 ${
                      settings.moveToRecycleBin
                        ? "translate-x-4 bg-black"
                        : "translate-x-0 bg-[#2a2a2a]"
                    }`} />
                  </div>
                </button>
              </div>
            </CardContent>
          </Card>

          {/* UI and Startup Preferences Card */}
          <Card>
            <CardHeader className="p-4">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-white" />
                UI & Startup Preferences
              </CardTitle>
              <CardDescription className="text-2xs">
                Configure look-and-feel, sorting defaults, and startup routines.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0 space-y-4">
              {/* Theme Selector */}
              <div className="flex items-center justify-between gap-4 p-2.5 rounded-md border border-border bg-secondary/10">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-white">App Theme</span>
                  <p className="text-2xs text-muted-foreground">Select a custom color tone for your workspace.</p>
                </div>
                <div className="flex bg-[#121212] border border-[#2a2a2a] p-0.5 rounded-md">
                  <button
                    type="button"
                    onClick={() => setTheme("monochrome")}
                    className={`text-[10px] font-semibold py-1 px-2.5 rounded transition-all cursor-pointer ${
                      theme === "monochrome"
                        ? "bg-white text-black font-bold"
                        : "text-muted-foreground hover:text-white"
                    }`}
                  >
                    Monochrome
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme("developer")}
                    className={`text-[10px] font-semibold py-1 px-2.5 rounded transition-all cursor-pointer ${
                      theme === "developer"
                        ? "bg-[#252830] text-white border border-[#3b82f6]/40 font-bold"
                        : "text-muted-foreground hover:text-white"
                    }`}
                  >
                    Developer
                  </button>
                </div>
              </div>

              {/* Auto Scan on Startup Toggle */}
              <div className="flex items-start justify-between gap-4 p-2.5 rounded-md border border-border bg-secondary/10">
                <div className="space-y-0.5 max-w-[80%]">
                  <span className="text-xs font-semibold text-white">Auto-scan on Startup</span>
                  <p className="text-2xs text-muted-foreground">
                    Automatically initialize a filesystem analysis scan when NodeSweeper starts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAutoScanOnStartup(!autoScanOnStartup)}
                  className="flex items-center self-center transition-colors focus:outline-none"
                >
                  <div className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 border ${
                    autoScanOnStartup
                      ? "bg-white border-white"
                      : "bg-transparent border-[#2a2a2a]"
                  }`}>
                    <div className={`w-3.5 h-3.5 rounded-full transition-transform duration-200 ${
                      autoScanOnStartup
                        ? "translate-x-4 bg-black"
                        : "translate-x-0 bg-[#2a2a2a]"
                    }`} />
                  </div>
                </button>
              </div>

              {/* Default Sort Order */}
              <div className="flex items-center justify-between gap-4 p-2.5 rounded-md border border-border bg-secondary/10">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-white">Default Sort Order</span>
                  <p className="text-2xs text-muted-foreground">Select default ordering of discovered folders.</p>
                </div>
                <select
                  value={defaultSort}
                  onChange={(e) => setDefaultSort(e.target.value as any)}
                  className="bg-[#121212] text-xs text-foreground border border-[#2a2a2a] rounded-md py-1.5 px-2 focus:outline-none focus:border-white/40 cursor-pointer"
                >
                  <option value="size-desc">Largest Size First</option>
                  <option value="size-asc">Smallest Size First</option>
                  <option value="name">Project Name (A-Z)</option>
                  <option value="date">Last Modified (Newest)</option>
                </select>
              </div>

              {/* Onboarding Reset */}
              <div className="flex items-center justify-between gap-4 p-2.5 rounded-md border border-border bg-secondary/10">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-white">Onboarding Tutorial</span>
                  <p className="text-2xs text-muted-foreground">Restart the first-launch setup wizard.</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    resetOnboarding();
                    addToast("Onboarding setup wizard reset. Refreshing app state...", "info");
                  }}
                  className="h-8 text-2xs gap-1 border-[#2a2a2a] hover:border-red-500 hover:text-red-400 hover:bg-red-500/10"
                >
                  <RotateCcw className="w-3 h-3" /> Reset Setup
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-xs font-semibold text-white flex items-center gap-1.5">
                <FileQuestion className="w-3.5 h-3.5 text-muted-foreground" />
                Why NodeSweeper?
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 text-2xs leading-relaxed text-muted-foreground space-y-2">
              <p>
                Node packages can contain tens of thousands of miniature nested files. Normal Windows deletion is notoriously sluggish.
              </p>
              <p>
                NodeSweeper is engineered to execute sweeping processes directly. When fully integrated into Tauri, it hooks into low-level Rust worker processes for highly responsive cleanup sequences.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Right Side: Scan Roots */}
        <div className="space-y-4">
          <Card className="flex flex-col">
            <CardHeader className="p-4">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Compass className="w-4 h-4 text-white" />
                Target Scan Directory Roots
              </CardTitle>
              <CardDescription className="text-2xs">
                Nodesweeper will traverse folders matching these absolute roots to seek node_modules blocks.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0 space-y-4 flex-1">
              <form onSubmit={handleAddRoot} className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. C:\Users\Developer\workspace"
                  value={newRoot}
                  onChange={(e) => setNewRoot(e.target.value)}
                  className="flex-1 bg-secondary text-xs text-foreground placeholder-muted-foreground border border-border rounded-md py-2 px-3 focus:outline-none focus:border-white/40 focus:ring-0 font-mono"
                />
                <Button type="submit" variant="outline" size="sm" className="h-9 px-3 gap-1">
                  <Plus className="w-3.5 h-3.5" /> Add
                </Button>
              </form>

              <div className="border border-border rounded-md overflow-hidden bg-secondary/10 divide-y divide-border max-h-[220px] overflow-y-auto">
                {settings.searchRoots.map((root) => (
                  <div key={root} className="p-3 flex items-center justify-between hover:bg-secondary/40 transition-colors group">
                    <div className="flex items-center gap-2">
                      <FolderOpen className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      <span className="font-mono text-2xs text-white select-text truncate max-w-[280px]">
                        {root}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveRoot(root)}
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-white hover:bg-secondary border border-transparent hover:border-border w-7 h-7 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
