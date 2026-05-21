import React, { useState } from "react";
import { useAppStore } from "@/store/useAppStore";
import { useScannerStore } from "@/store/useScannerStore";
import { Button } from "@/components/ui/Button";
import {
  ArrowRight,
  ArrowLeft,
  Plus,
  Trash2,
  Shield,
  Zap,
  Check,
  FolderOpen,
} from "lucide-react";

const STEPS = [
  { id: "welcome", label: "Welcome" },
  { id: "directories", label: "Directories" },
  { id: "safety", label: "Safety" },
  { id: "ready", label: "Ready" },
];

export const Onboarding: React.FC = () => {
  const { completeOnboarding } = useAppStore();
  const { settings, addSearchRoot, removeSearchRoot } = useScannerStore();
  const [step, setStep] = useState(0);
  const [newPath, setNewPath] = useState("");

  const handleSkip = () => {
    completeOnboarding();
  };

  const handleNext = () => {
    if (step < STEPS.length - 1) {
      setStep(step + 1);
    } else {
      completeOnboarding();
    }
  };

  const handleBack = () => {
    if (step > 0) setStep(step - 1);
  };

  const handleAddPath = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPath.trim();
    if (trimmed) {
      await addSearchRoot(trimmed);
      setNewPath("");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0a0a0a] flex items-center justify-center font-sans">
      <div className="w-full max-w-lg p-8 space-y-8">
        {/* Progress dots */}
        <div className="flex items-center justify-center gap-2">
          {STEPS.map((s, i) => (
            <div
              key={s.id}
              className={`h-1 rounded-full transition-all duration-300 ${
                i === step
                  ? "w-8 bg-white"
                  : i < step
                  ? "w-4 bg-white/60"
                  : "w-4 bg-[#2a2a2a]"
              }`}
            />
          ))}
        </div>

        {/* Step content */}
        <div className="min-h-[320px] flex flex-col">
          {/* Step 0: Welcome */}
          {step === 0 && (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6">
              <div className="w-16 h-16 rounded-xl border border-[#2a2a2a] bg-[#121212] flex items-center justify-center">
                <Zap className="w-8 h-8 text-white" />
              </div>
              <div className="space-y-3">
                <h1 className="text-2xl font-bold text-white tracking-tight">
                  Welcome to NodeSweeper
                </h1>
                <p className="text-sm text-muted-foreground leading-relaxed max-w-sm">
                  Find and clean up <code className="text-white bg-[#1a1a1a] px-1.5 py-0.5 rounded text-xs">node_modules</code> folders
                  across your entire filesystem. Reclaim gigabytes of disk space
                  in seconds.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-4 pt-4 w-full max-w-sm">
                <div className="p-3 rounded-md border border-[#2a2a2a] bg-[#121212] text-center">
                  <p className="text-xs font-bold text-white">Fast</p>
                  <p className="text-2xs text-muted-foreground mt-1">Rust-powered scanning</p>
                </div>
                <div className="p-3 rounded-md border border-[#2a2a2a] bg-[#121212] text-center">
                  <p className="text-xs font-bold text-white">Safe</p>
                  <p className="text-2xs text-muted-foreground mt-1">Recycle bin support</p>
                </div>
                <div className="p-3 rounded-md border border-[#2a2a2a] bg-[#121212] text-center">
                  <p className="text-xs font-bold text-white">Smart</p>
                  <p className="text-2xs text-muted-foreground mt-1">System path protection</p>
                </div>
              </div>
            </div>
          )}

          {/* Step 1: Add directories */}
          {step === 1 && (
            <div className="flex-1 flex flex-col space-y-5">
              <div className="text-center space-y-2">
                <h2 className="text-xl font-bold text-white">Choose scan directories</h2>
                <p className="text-xs text-muted-foreground">
                  Add the root folders where your projects live. NodeSweeper will
                  recursively search for <code className="text-white bg-[#1a1a1a] px-1 py-0.5 rounded text-2xs">node_modules</code> inside them.
                </p>
              </div>

              <form onSubmit={handleAddPath} className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. C:\Users\You\Projects"
                  value={newPath}
                  onChange={(e) => setNewPath(e.target.value)}
                  className="flex-1 bg-[#121212] text-xs text-white placeholder-muted-foreground border border-[#2a2a2a] rounded-md py-2.5 px-3 focus:outline-none focus:border-white/40 font-mono"
                  autoFocus
                />
                <Button type="submit" variant="primary" size="sm" className="h-10 px-4">
                  <Plus className="w-3.5 h-3.5" /> Add
                </Button>
              </form>

              <div className="flex-1 border border-[#2a2a2a] rounded-md bg-[#0c0c0c] overflow-y-auto max-h-[200px] divide-y divide-[#1a1a1a]">
                {settings.searchRoots.length === 0 ? (
                  <div className="p-6 text-center text-muted-foreground text-xs italic">
                    <FolderOpen className="w-8 h-8 mx-auto mb-2 text-muted-foreground/40" />
                    No directories added yet. Add at least one to get started.
                  </div>
                ) : (
                  settings.searchRoots.map((root) => (
                    <div
                      key={root}
                      className="px-3 py-2.5 flex items-center justify-between group hover:bg-[#121212] transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FolderOpen className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                        <span className="text-xs font-mono text-white truncate">
                          {root}
                        </span>
                      </div>
                      <button
                        onClick={() => removeSearchRoot(root)}
                        className="text-muted-foreground hover:text-red-400 p-1 rounded transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Step 2: Safety explanation */}
          {step === 2 && (
            <div className="flex-1 flex flex-col items-center justify-center space-y-6">
              <div className="w-14 h-14 rounded-xl border border-[#2a2a2a] bg-[#121212] flex items-center justify-center">
                <Shield className="w-7 h-7 text-white" />
              </div>
              <div className="text-center space-y-2">
                <h2 className="text-xl font-bold text-white">Safe by default</h2>
                <p className="text-xs text-muted-foreground leading-relaxed max-w-sm">
                  NodeSweeper only targets <code className="text-white bg-[#1a1a1a] px-1 py-0.5 rounded text-2xs">node_modules</code> folders.
                  Your source code, configuration files, and other data are never touched.
                </p>
              </div>

              <div className="space-y-3 w-full max-w-sm">
                <div className="flex items-start gap-3 p-3 rounded-md border border-[#2a2a2a] bg-[#121212]">
                  <Check className="w-4 h-4 text-white mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-white">Recycle Bin by default</p>
                    <p className="text-2xs text-muted-foreground mt-0.5">
                      Deleted folders go to the Recycle Bin. You can restore them anytime.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-md border border-[#2a2a2a] bg-[#121212]">
                  <Check className="w-4 h-4 text-white mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-white">System paths protected</p>
                    <p className="text-2xs text-muted-foreground mt-0.5">
                      Windows, Program Files, and AppData are automatically excluded.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-md border border-[#2a2a2a] bg-[#121212]">
                  <Check className="w-4 h-4 text-white mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-white">Dry Run mode available</p>
                    <p className="text-2xs text-muted-foreground mt-0.5">
                      Test everything without actually deleting anything.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Ready */}
          {step === 3 && (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6">
              <div className="w-16 h-16 rounded-xl border border-[#2a2a2a] bg-white flex items-center justify-center">
                <Zap className="w-8 h-8 text-black" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-white">You're all set</h2>
                <p className="text-xs text-muted-foreground leading-relaxed max-w-sm">
                  {settings.searchRoots.length > 0
                    ? `NodeSweeper will scan ${settings.searchRoots.length} director${settings.searchRoots.length === 1 ? "y" : "ies"} for node_modules folders.`
                    : "You can add scan directories later from the sidebar or settings."}
                </p>
              </div>

              <div className="text-2xs text-muted-foreground/60 space-y-1">
                <p>Tip: Press <kbd className="px-1.5 py-0.5 rounded border border-[#2a2a2a] bg-[#121212] text-white text-3xs font-mono">Ctrl+K</kbd> anytime to open the command palette</p>
              </div>
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between pt-4 border-t border-[#1a1a1a]">
          <button
            onClick={handleSkip}
            className="text-xs text-muted-foreground hover:text-white transition-colors"
          >
            Skip setup
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button variant="outline" size="sm" onClick={handleBack}>
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={handleNext}>
              {step === STEPS.length - 1 ? (
                <>Get Started <Zap className="w-3.5 h-3.5" /></>
              ) : (
                <>Continue <ArrowRight className="w-3.5 h-3.5" /></>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
