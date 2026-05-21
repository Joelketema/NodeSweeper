import React, { useState } from "react";
import { useScannerStore } from "@/store/useScannerStore";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { ShieldCheck, Plus, Trash2, FolderLock, HelpCircle } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

const LOCKED_SYSTEM_PATHS = [
  "C:\\Windows",
  "C:\\Program Files",
  "C:\\Program Files (x86)",
];

export const Exclusions: React.FC = () => {
  const { exclusions, addExclusion, removeExclusion } = useScannerStore();
  const [newPath, setNewPath] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPath.trim();
    if (!trimmed) return;
    addExclusion(trimmed);
    setNewPath("");
  };

  return (
    <div className="flex flex-col h-full space-y-4 overflow-y-auto pr-1">
      {/* Header */}
      <div className="border-b border-border/40 pb-4">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          Exclusion Rules
        </h1>
        <p className="text-xs text-muted-foreground">
          Define directories that should never be scanned or cleaned under any circumstances.
        </p>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
        {/* Left Side: Rule Creator */}
        <div className="md:col-span-1 space-y-4">
          <Card>
            <CardHeader className="p-4">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Plus className="w-4 h-4 text-white" />
                Add Custom Exclusion
              </CardTitle>
              <CardDescription className="text-2xs">
                Specify an absolute folder path. NodeSweeper will automatically bypass this directory and all its subfolders.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <form onSubmit={handleAdd} className="space-y-3">
                <div>
                  <input
                    type="text"
                    placeholder="e.g. C:\workspace\exclusions"
                    value={newPath}
                    onChange={(e) => setNewPath(e.target.value)}
                    className="w-full bg-secondary text-xs text-foreground placeholder-muted-foreground border border-border rounded-md py-2 px-3 focus:outline-none focus:border-white/40 focus:ring-0 font-mono"
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full h-9 text-xs">
                  Save Exclusion Rule
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardContent className="p-4 space-y-2 text-2xs leading-relaxed text-muted-foreground">
              <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-white">
                <ShieldCheck className="w-4 h-4 text-muted-foreground" /> System Guardrails Active
              </div>
              <p>
                Core operating system files and common program structures are automatically locked by NodeSweeper's internal protection engine to prevent unintended application failures.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Right Side: Exclusions List */}
        <div className="md:col-span-2 space-y-4">
          <Card className="flex flex-col">
            <CardHeader className="p-4 border-b border-border bg-secondary/40">
              <CardTitle className="text-sm font-bold flex items-center justify-between">
                <span>Active Safety Rules</span>
                <Badge variant="secondary" className="font-mono border border-border">
                  {exclusions.length} total
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 flex-1 divide-y divide-border/30 overflow-y-auto max-h-[450px]">
              {exclusions.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground text-xs italic flex flex-col items-center gap-2">
                  <HelpCircle className="w-8 h-8 text-muted-foreground/35" />
                  No exclusion pathways registered.
                </div>
              ) : (
                exclusions.map((path) => {
                  const isLocked = LOCKED_SYSTEM_PATHS.includes(path);
                  return (
                    <div
                      key={path}
                      className="p-3.5 flex items-center justify-between hover:bg-secondary/30 transition-colors group"
                    >
                      <div className="flex items-center gap-3">
                        {isLocked ? (
                          <FolderLock className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        ) : (
                          <div className="w-1.5 h-1.5 rounded-full bg-white" />
                        )}
                        <span className="font-mono text-xs text-foreground select-text truncate max-w-[420px]">
                          {path}
                        </span>
                      </div>
                      
                      <div>
                        {isLocked ? (
                          <Badge variant="secondary" className="h-5 border border-border">Locked System</Badge>
                        ) : (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => removeExclusion(path)}
                            className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-white hover:bg-secondary w-7 h-7 border border-transparent hover:border-border transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
