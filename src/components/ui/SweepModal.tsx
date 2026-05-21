import React from "react";
import { useScannerStore } from "@/store/useScannerStore";
import { formatBytes } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import {
  ShieldAlert,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  FolderLock,
  RefreshCw,
  X,
  Sparkles,
  Play
} from "lucide-react";

export const SweepModal: React.FC = () => {
  const {
    deleteStatus,
    deleteProgress,
    failedPaths,
    items,
    settings,
    resetDeletion,
    startDeletion,
    cancelDeletion,
  } = useScannerStore();

  if (deleteStatus === "idle") return null;

  const activeItems = items.filter((item) => item.checked && !item.deleted);
  const selectedCount = activeItems.length;
  const reclaimableSize = activeItems.reduce((acc, curr) => acc + (curr.size ?? 0), 0);

  // Take top 5 largest items for the confirmation preview
  const topFiveItems = [...activeItems]
    .sort((a, b) => (b.size ?? 0) - (a.size ?? 0))
    .slice(0, 5);

  // Deletion count aggregates
  const deletedCount = deleteProgress?.deletedCount ?? 0;
  const totalCount = deleteProgress?.totalCount ?? 0;
  const progressPercent = deleteProgress?.progressPercent !== undefined
    ? deleteProgress.progressPercent
    : (totalCount > 0 ? Math.round((deletedCount / totalCount) * 100) : 0);
  
  // Calculate size freed in the current session (from checked but deleted items)
  const sessionFreed = items
    .filter((item) => item.deleted)
    .reduce((acc, curr) => acc + (curr.size ?? 0), 0);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 transition-all duration-300 font-sans select-none animate-in fade-in duration-200">
      
      {/* Modal Dialog Frame */}
      <div className="relative w-full max-w-lg bg-[#0c0c0c] border border-border rounded-md shadow-2xl p-6 overflow-hidden max-h-[90vh] flex flex-col justify-between transition-transform duration-300 scale-100 animate-in zoom-in-95 duration-200">
        
        {/* Modal Close Button (available in non-deleting states for safety) */}
        {deleteStatus !== "deleting" && (
          <button
            onClick={resetDeletion}
            className="absolute top-4 right-4 text-white/30 hover:text-white transition-colors focus:outline-none p-1 rounded hover:bg-white/5"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* --- STATE: CONFIRMING --- */}
        {deleteStatus === "confirming" && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-secondary text-white border border-border flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-wide">Sweep Confirmation</h3>
                <p className="text-3xs text-muted-foreground mt-0.5">Please verify targets before executing sweeping procedures.</p>
              </div>
            </div>

            {/* Folder Metrics Dashboard */}
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-md border border-border bg-secondary/15 font-mono">
              <div className="space-y-0.5">
                <span className="text-4xs text-muted-foreground uppercase tracking-widest leading-none">TARGET FOLDERS</span>
                <p className="text-base font-bold text-white">{selectedCount}</p>
              </div>
              <div className="space-y-0.5">
                <span className="text-4xs text-muted-foreground uppercase tracking-widest leading-none">RECLAIMABLE SPACE</span>
                <p className="text-base font-bold text-white font-mono">
                  {formatBytes(reclaimableSize)}
                </p>
              </div>
            </div>

            {/* Largest Folders Preview Warning */}
            {selectedCount > 0 && (
              <div className="space-y-1.5">
                <span className="text-4xs text-[#888888] uppercase tracking-widest font-mono font-bold leading-none px-1">
                  Largest Folders to Sweep
                </span>
                <div className="bg-black border border-border rounded-md p-2.5 max-h-[140px] overflow-y-auto font-mono text-3xs text-muted-foreground divide-y divide-border/20 select-text cursor-default scrollbar-thin">
                  {topFiveItems.map((item) => (
                    <div key={item.id} className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                      <span className="truncate text-white/90 font-medium" title={item.path}>
                        {item.projectName}
                      </span>
                      <span className="text-white/60 text-right flex-shrink-0 font-semibold">
                        {item.size === null ? "calculating..." : formatBytes(item.size)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Dry Run simulation notice */}
            {settings.dryRun && (
              <div className="flex items-start gap-2.5 p-3 rounded-md border border-border bg-secondary/10 text-white">
                <Sparkles className="w-4 h-4 text-white flex-shrink-0 mt-0.5" />
                <div className="text-3xs leading-relaxed">
                  <span className="font-bold">Simulation Mode Active (Dry Run)</span>
                  <p className="text-muted-foreground mt-0.5">The engine will simulate deleting all target directories to test performance, but no actual drive alterations will be committed.</p>
                </div>
              </div>
            )}

            {/* Security Alerts */}
            <div className={`flex items-start gap-2.5 p-3 rounded-md border ${
              settings.moveToRecycleBin
                ? "border-border bg-secondary/15 text-white"
                : "border-red-950 bg-red-950/15 text-red-400"
            }`}>
              <ShieldAlert className={`w-4 h-4 flex-shrink-0 mt-0.5 ${
                settings.moveToRecycleBin ? "text-muted-foreground" : "text-red-500"
              }`} />
              <div className="text-3xs leading-relaxed">
                <span className="font-bold">
                  {settings.moveToRecycleBin ? "Recycle Bin Protection Active" : "Warning: Permanent Wiping Enabled"}
                </span>
                <p className="text-muted-foreground mt-0.5">
                  {settings.moveToRecycleBin
                    ? "Target directories will be moved safely to the Recycle Bin. In case of accidental deletion, folders can be restored back instantly."
                    : "Directories will be destroyed permanently from target disk sectors. This will bypass the Recycle Bin completely and cannot be undone."}
                </p>
              </div>
            </div>

            {/* Buttons */}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={resetDeletion}>
                Cancel
              </Button>
              <Button
                variant={settings.moveToRecycleBin ? "primary" : "destructive"}
                size="sm"
                className="gap-1.5"
                onClick={() => startDeletion()}
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Confirm Sweep
              </Button>
            </div>
          </div>
        )}

        {/* --- STATE: DELETING --- */}
        {deleteStatus === "deleting" && (
          <div className="flex flex-col items-center justify-center py-6 space-y-6">
            
            {/* Animated Circular Progress Meter */}
            <div className="relative w-28 h-28 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                {/* Base circle track */}
                <circle
                  cx="56"
                  cy="56"
                  r="48"
                  className="stroke-border"
                  strokeWidth="3"
                  fill="transparent"
                />
                {/* Filling indicator */}
                <circle
                  cx="56"
                  cy="56"
                  r="48"
                  className="stroke-white transition-all duration-300 ease-out"
                  strokeWidth="3"
                  fill="transparent"
                  strokeDasharray={2 * Math.PI * 48}
                  strokeDashoffset={2 * Math.PI * 48 * (1 - progressPercent / 100)}
                  strokeLinecap="round"
                />
              </svg>
              {/* Text overlay in the middle of SVG */}
              <div className="absolute flex flex-col items-center justify-center font-mono">
                <span className="text-lg font-black text-white leading-none">{progressPercent}%</span>
                <span className="text-4xs text-muted-foreground font-semibold uppercase tracking-wider mt-1">CLEANED</span>
              </div>
            </div>

            <div className="text-center space-y-1.5 w-full">
              <span className="text-white text-3xs font-semibold uppercase tracking-widest font-mono">
                Wiping dependency trees...
              </span>
              <h4 className="text-xs font-semibold text-white leading-none">
                Sweeping Folder {deletedCount} of {totalCount}
              </h4>
              
              {/* Active path scrolling marquee */}
              <div className="bg-secondary/20 border border-border rounded p-2 text-4xs font-mono text-muted-foreground w-full overflow-hidden text-ellipsis whitespace-nowrap select-text cursor-default">
                {deleteProgress?.currentPath}
              </div>
            </div>

            {/* Cancel Button */}
            <Button
              variant="outline"
              size="sm"
              className="hover:bg-secondary hover:text-white h-8 px-4"
              onClick={cancelDeletion}
            >
              Cancel Deletion
            </Button>
          </div>
        )}

        {/* --- STATE: COMPLETED --- */}
        {deleteStatus === "completed" && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-secondary text-white border border-border flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-wide">Storage Safely Reclaimed</h3>
                <p className="text-3xs text-muted-foreground mt-0.5">Sweep operation finalized. Storage directories cleared.</p>
              </div>
            </div>

            {/* Reclaim breakdown card */}
            <div className="p-4 rounded-md border border-border bg-secondary/15 text-center font-sans space-y-1">
              <span className="text-4xs text-muted-foreground uppercase tracking-widest font-mono leading-none">TOTAL SESSION STORAGE FREED</span>
              <h4 className="text-xl font-bold text-white font-mono">
                {formatBytes(sessionFreed)}
              </h4>
            </div>

            <div className="text-3xs text-muted-foreground leading-normal bg-[#0a0a0a] p-3 rounded-md border border-border">
              <p className="font-semibold text-white">Wiped Items Summary:</p>
              <ul className="list-disc pl-4 space-y-1 mt-1 font-mono text-muted-foreground select-text">
                <li>Total node_modules deleted: {items.filter(i => i.deleted).length} folders</li>
                <li>Simulated dry-run: {settings.dryRun ? "Yes (mock storage freed)" : "No (physical storage freed)"}</li>
                <li>Deleted destination: {settings.moveToRecycleBin && !settings.dryRun ? "Recycle Bin" : "Permanent Erasure"}</li>
              </ul>
            </div>

            {/* Button */}
            <div className="flex justify-end pt-1">
              <Button variant="primary" size="sm" onClick={resetDeletion}>
                Done
              </Button>
            </div>
          </div>
        )}

        {/* --- STATE: CANCELLED --- */}
        {deleteStatus === "cancelled" && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-secondary text-white border border-border flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-wide">Sweeper Interrupted</h3>
                <p className="text-3xs text-muted-foreground mt-0.5">The delete operation was safely halted mid-way.</p>
              </div>
            </div>

            <div className="p-4 rounded-md border border-border bg-secondary/15 text-center font-sans space-y-1">
              <span className="text-4xs text-muted-foreground uppercase tracking-widest font-mono leading-none">PARTIAL STORAGE CLEANED</span>
              <h4 className="text-xl font-bold text-white font-mono">
                {formatBytes(sessionFreed)}
              </h4>
            </div>

            <p className="text-3xs text-muted-foreground leading-relaxed">
              The operation was cancelled by user override. Remaining folders in the queue were safely skipped. Any directories deleted prior to the cancellation have been processed.
            </p>

            {/* Button */}
            <div className="flex justify-end pt-1">
              <Button variant="outline" size="sm" onClick={resetDeletion}>
                Close
              </Button>
            </div>
          </div>
        )}

        {/* --- STATE: FAILED --- */}
        {deleteStatus === "failed" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-secondary text-white border border-border flex items-center justify-center">
                <FolderLock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-wide">Sweeper Completed with Locked Items</h3>
                <p className="text-3xs text-muted-foreground mt-0.5">We encountered locked or protected directories during execution.</p>
              </div>
            </div>

            <div className="p-3 bg-[#0c0c0c] border border-border rounded-md text-3xs text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <p className="leading-normal text-muted-foreground">
                Skipped <span className="font-bold text-white">{failedPaths.length} folders</span> due to system permission blocks, administration limits, or active processes locking dependencies.
              </p>
            </div>

            {/* Locked Folders Terminal Listing */}
            <div className="space-y-1">
              <span className="text-4xs text-muted-foreground uppercase tracking-widest font-mono font-bold leading-none px-1">
                LOCKED DIRECTORY LISTING ({failedPaths.length})
              </span>
              <div className="bg-black border border-border rounded-md p-2.5 max-h-[120px] overflow-y-auto font-mono text-3xs text-muted-foreground divide-y divide-border/20 select-text cursor-default scrollbar-thin">
                {failedPaths.map((path) => (
                  <div key={path} className="py-1 first:pt-0 last:pb-0 truncate" title={path}>
                    {path}
                  </div>
                ))}
              </div>
            </div>

            {/* Buttons */}
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" size="sm" onClick={resetDeletion}>
                Dismiss
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 hover:bg-secondary hover:text-white"
                onClick={() => startDeletion(failedPaths)}
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry Locked Paths
              </Button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
