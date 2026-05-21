import React, { useState } from "react";
import { useScannerStore } from "@/store/useScannerStore";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  ToggleLeft,
  ToggleRight,
  Trash2,
  FolderOpen,
  Plus,
  Compass,
  FileQuestion,
  Settings2
} from "lucide-react";

export const Settings: React.FC = () => {
  const { settings, updateSettings } = useScannerStore();
  const [newRoot, setNewRoot] = useState("");

  const handleToggleDryRun = () => {
    updateSettings({ dryRun: !settings.dryRun });
  };

  const handleToggleRecycle = () => {
    updateSettings({ moveToRecycleBin: !settings.moveToRecycleBin });
  };

  const handleAddRoot = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newRoot.trim();
    if (!trimmed) return;
    if (settings.searchRoots.includes(trimmed)) return;
    updateSettings({
      searchRoots: [...settings.searchRoots, trimmed],
    });
    setNewRoot("");
  };

  const handleRemoveRoot = (rootToRemove: string) => {
    updateSettings({
      searchRoots: settings.searchRoots.filter((r) => r !== rootToRemove),
    });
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
                <Settings2 className="w-4 h-4 text-indigo-400" />
                Sweeping Safety Controls
              </CardTitle>
              <CardDescription className="text-2xs">
                Fine-tune safety filters before sweeping target storage lanes.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0 space-y-4">
              {/* Dry Run Toggle */}
              <div className="flex items-start justify-between gap-4 p-2.5 rounded-lg border border-border/50 bg-[#0d0d11]/10">
                <div className="space-y-0.5 max-w-[80%]">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-white">Simulation Mode (Dry Run)</span>
                    {settings.dryRun && (
                      <Badge variant="purple" className="scale-[0.8] origin-left">Active</Badge>
                    )}
                  </div>
                  <p className="text-2xs text-muted-foreground">
                    Perform a completely harmless mock cleanup. Files are not removed, but space stats and logs are simulated in real-time.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleDryRun}
                  className="text-muted-foreground hover:text-indigo-400 transition-colors focus:outline-none"
                >
                  {settings.dryRun ? (
                    <ToggleRight className="w-9 h-9 text-indigo-500" />
                  ) : (
                    <ToggleLeft className="w-9 h-9 text-[#2e2e38]" />
                  )}
                </button>
              </div>

              {/* Recycle Bin Toggle */}
              <div className="flex items-start justify-between gap-4 p-2.5 rounded-lg border border-border/50 bg-[#0d0d11]/10">
                <div className="space-y-0.5 max-w-[80%]">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-white">Move to Recycle Bin</span>
                    {settings.moveToRecycleBin && (
                      <Badge variant="success" className="scale-[0.8] origin-left">Safe</Badge>
                    )}
                  </div>
                  <p className="text-2xs text-muted-foreground">
                    Instead of wiping files permanently from the drive, send them safely to the Recycle Bin. Allows easy recovery if needed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleRecycle}
                  className="text-muted-foreground hover:text-indigo-400 transition-colors focus:outline-none"
                >
                  {settings.moveToRecycleBin ? (
                    <ToggleRight className="w-9 h-9 text-emerald-500" />
                  ) : (
                    <ToggleLeft className="w-9 h-9 text-[#2e2e38]" />
                  )}
                </button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-[#222227] bg-[#111115]/50">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-xs font-bold text-[#a1a1aa] flex items-center gap-1.5">
                <FileQuestion className="w-3.5 h-3.5 text-indigo-400" />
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
                <Compass className="w-4 h-4 text-indigo-400" />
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
                  className="flex-1 bg-[#151518] text-xs text-foreground placeholder-muted-foreground border border-border/80 rounded-md py-2 px-3 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 font-mono"
                />
                <Button type="submit" variant="outline" size="sm" className="h-9 px-3 gap-1">
                  <Plus className="w-3.5 h-3.5" /> Add
                </Button>
              </form>

              <div className="border border-border/50 rounded-md overflow-hidden bg-[#0d0d11]/15 divide-y divide-border/30 max-h-[220px] overflow-y-auto">
                {settings.searchRoots.map((root) => (
                  <div key={root} className="p-3 flex items-center justify-between hover:bg-[#151518]/20 transition-colors group">
                    <div className="flex items-center gap-2">
                      <FolderOpen className="w-4 h-4 text-indigo-400/80 flex-shrink-0" />
                      <span className="font-mono text-2xs text-white select-text truncate max-w-[280px]">
                        {root}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveRoot(root)}
                      className="opacity-0 group-hover:opacity-100 hover:text-red-400 hover:bg-red-500/10 w-7 h-7 transition-all"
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
