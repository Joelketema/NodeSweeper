import React, { useState, useEffect, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useScannerStore } from "@/store/useScannerStore";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Progress } from "@/components/ui/Progress";
import { formatBytes, formatDuration, truncatePath } from "@/lib/utils";
import {
  Play,
  Pause,
  RotateCcw,
  Trash2,
  Search,
  CheckSquare,
  Square,
  Terminal,
  FolderDot,
  Clock,
  HardDrive,
  FileCode,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  Plus
} from "lucide-react";

export const Dashboard: React.FC = () => {
  const {
    status,
    items,
    stats,
    settings,
    logs,
    startScan,
    pauseScan,
    resetScan,
    toggleItem,
    toggleAllItems,
    deleteSelected,
    clearLogs,
    openInExplorer,
    addSearchRoot
  } = useScannerStore();

  const { defaultSort } = useAppStore();
  const [sortBy, setSortBy] = useState<"size-desc" | "size-asc" | "date" | "name">(defaultSort);
  const [sizeThreshold, setSizeThreshold] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [showConsole, setShowConsole] = useState(true);
  const terminalEndRef = useRef<HTMLDivElement>(null);
  const parentRef = useRef<HTMLDivElement>(null);

  const sortedAndFilteredItems = React.useMemo(() => {
    const activeItems = items.filter(item => !item.deleted);
    const filtered = activeItems.filter((item) => {
      const matchesSearch =
        item.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.path.toLowerCase().includes(searchQuery.toLowerCase());
      
      if (!matchesSearch) return false;

      if (sizeThreshold !== null) {
        if (item.size === null || item.size < sizeThreshold) {
          return false;
        }
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "size-desc") {
        return (b.size ?? 0) - (a.size ?? 0);
      }
      if (sortBy === "size-asc") {
        return (a.size ?? 0) - (b.size ?? 0);
      }
      if (sortBy === "name") {
        return a.projectName.localeCompare(b.projectName);
      }
      if (sortBy === "date") {
        const dateA = a.lastModified ? new Date(a.lastModified).getTime() : 0;
        const dateB = b.lastModified ? new Date(b.lastModified).getTime() : 0;
        return dateB - dateA;
      }
      return 0;
    });
  }, [items, searchQuery, sortBy, sizeThreshold]);

  const rowVirtualizer = useVirtualizer({
    count: sortedAndFilteredItems.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 46,
    overscan: 10,
  });

  // Sync with defaultSort if it changes (e.g. from Command Palette)
  useEffect(() => {
    setSortBy(defaultSort);
  }, [defaultSort]);

  // Auto-scroll terminal logs
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs]);

  const activeItems = items.filter(item => !item.deleted);
  const selectedItems = activeItems.filter(item => item.checked);
  
  const allChecked = sortedAndFilteredItems.length > 0 && sortedAndFilteredItems.every(i => i.checked);
  const someChecked = sortedAndFilteredItems.length > 0 && sortedAndFilteredItems.some(i => i.checked) && !allChecked;

  const handleToggleAll = () => {
    toggleAllItems(!allChecked);
  };

  const handleSweep = async () => {
    if (selectedItems.length === 0) return;
    await deleteSelected();
  };

  // Determine progress percentage for visual cues
  const getProgressValue = () => {
    if (status === "idle") return 0;
    if (status === "completed") return 100;
    if (status === "scanning") {
      // Calculate based on items found vs max expected
      return Math.min(95, Math.round((items.length / 9) * 100));
    }
    if (status === "cleaning") {
      const deletedCount = items.filter(i => i.deleted).length;
      const totalToClean = items.filter(i => i.checked || i.deleted).length;
      return totalToClean > 0 ? Math.round((deletedCount / totalToClean) * 100) : 100;
    }
    return 50;
  };

  // Log style colorizer
  const getLogColor = (log: string) => {
    if (log.startsWith("[SUCCESS]")) return "text-white font-medium";
    if (log.startsWith("[FOUND]")) return "text-white/90";
    if (log.startsWith("[EXCLUDED]")) return "text-muted-foreground/80";
    if (log.startsWith("[DELETING]")) return "text-white/70";
    if (log.startsWith("[SYSTEM]")) return "text-white/60";
    if (log.startsWith("[DRY-RUN]")) return "text-white/80";
    return "text-muted-foreground";
  };

  return (
    <div className="flex flex-col h-full space-y-4 overflow-y-auto pr-1">
      {/* Upper Control Bar */}
      <div className="flex items-center justify-between border-b border-border/40 pb-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            Developer Sweeper Dashboard
            {settings.dryRun && (
              <Badge variant="secondary" className="h-5 border-border">DRY RUN ACTIVE</Badge>
            )}
          </h1>
          <p className="text-xs text-muted-foreground">
            Analyze active node_modules and free up gigabytes of storage safely.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {status === "scanning" ? (
            <Button variant="secondary" size="sm" onClick={pauseScan}>
              <Pause className="w-3.5 h-3.5" /> Pause Scan
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() => startScan()}
              disabled={status === "cleaning"}
            >
              <Play className="w-3.5 h-3.5" /> 
              {status === "paused" ? "Resume Scan" : "Start Full Scan"}
            </Button>
          )}

          {(status === "scanning" || status === "paused" || status === "completed") && (
            <Button variant="outline" size="sm" onClick={resetScan}>
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </Button>
          )}

          <Button
            variant="destructive"
            size="sm"
            onClick={handleSweep}
            disabled={selectedItems.length === 0 || status === "scanning" || status === "cleaning"}
          >
            <Trash2 className="w-3.5 h-3.5" /> 
            {status === "cleaning" ? "Sweeping..." : `Sweep Selected (${selectedItems.length})`}
          </Button>
        </div>
      </div>

      {/* Progress & Active Status Alert */}
      {(status === "scanning" || status === "cleaning" || status === "paused") && (
        <Card className="border-border bg-card">
          <CardContent className="p-4 flex flex-col space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-foreground font-semibold uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                {status === "scanning" && "Filesystem Analysis in Progress"}
                {status === "paused" && "Analysis Paused"}
                {status === "cleaning" && "Executing Sweeping Sequence"}
              </span>
              <span className="text-muted-foreground font-mono">
                {getProgressValue()}%
              </span>
            </div>
            <Progress value={getProgressValue()} animated={status !== "paused"} />
          </CardContent>
        </Card>
      )}

      {/* Stats Cards Section */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="hover:border-border/80 transition-colors">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="text-muted-foreground">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xs text-muted-foreground uppercase font-semibold tracking-wider">Reclaimable</p>
              <h3 className="text-lg font-bold text-white font-mono mt-0.5">
                {formatBytes(stats.spaceReclaimable)}
              </h3>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:border-border/80 transition-colors">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="text-muted-foreground">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xs text-muted-foreground uppercase font-semibold tracking-wider">Storage Cleaned</p>
              <h3 className="text-lg font-bold text-white font-mono mt-0.5">
                {formatBytes(stats.spaceCleaned)}
              </h3>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:border-border/80 transition-colors">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="text-muted-foreground">
              <FolderDot className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xs text-muted-foreground uppercase font-semibold tracking-wider">Folders Scanned</p>
              <h3 className="text-lg font-bold text-white font-mono mt-0.5">
                {stats.totalFoldersScanned}
              </h3>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:border-border/80 transition-colors">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="text-muted-foreground">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xs text-muted-foreground uppercase font-semibold tracking-wider">Duration</p>
              <h3 className="text-lg font-bold text-white font-mono mt-0.5">
                {formatDuration(stats.elapsedTime)}
              </h3>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main List Section */}
      <Card className="flex-1 flex flex-col min-h-[300px]">
        <div className="p-4 border-b border-border/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search and Filters */}
          <div className="flex flex-1 items-center gap-3 max-w-xl">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Filter by project or path..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#121212] text-sm text-foreground placeholder-muted-foreground border border-[#2a2a2a] rounded-md py-2 pl-9 pr-4 focus:outline-none focus:border-white/40 focus:ring-0"
              />
            </div>
            
            <select
              value={sizeThreshold ?? ""}
              onChange={(e) => {
                const val = e.target.value;
                setSizeThreshold(val ? Number(val) : null);
              }}
              className="bg-[#121212] text-xs text-foreground border border-[#2a2a2a] rounded-md py-2.5 px-3 focus:outline-none focus:border-white/40 cursor-pointer"
            >
              <option value="">All Sizes</option>
              <option value={100 * 1024 * 1024}>&gt; 100 MB</option>
              <option value={500 * 1024 * 1024}>&gt; 500 MB</option>
              <option value={1024 * 1024 * 1024}>&gt; 1 GB</option>
              <option value={5 * 1024 * 1024 * 1024}>&gt; 5 GB</option>
            </select>
          </div>

          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <div>
              Total: <span className="text-white font-mono font-semibold">{activeItems.length}</span> projects
            </div>
            <div>
              Checked: <span className="text-white font-mono font-semibold">{selectedItems.length}</span> selected
            </div>
          </div>
        </div>

        {/* Directory List Table */}
        <div className="flex-1 flex flex-col min-h-0 bg-[#0c0c0c] rounded-b-lg">
          {sortedAndFilteredItems.length === 0 ? (
            (() => {
              const isNoRoots = settings.searchRoots.length === 0;
              const isScanningNoItems = status === "scanning" && items.length === 0;
              const isWorkspaceClean = status === "completed" && items.length === 0;
              const isIdleWithRoots = status === "idle" && settings.searchRoots.length > 0;
              const isSearchEmpty = items.length > 0 && sortedAndFilteredItems.length === 0;

              if (isNoRoots) {
                return (
                  <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground p-8 space-y-4">
                    <FolderDot className="w-12 h-12 text-muted-foreground/35" />
                    <div className="text-center max-w-sm">
                      <p className="text-sm font-semibold text-white">No scan locations configured</p>
                      <p className="text-xs text-muted-foreground/75 mt-1">
                        Add a root folder to scan for node_modules.
                      </p>
                    </div>
                    <div className="flex gap-2 w-full max-w-xs justify-center pt-2">
                      <form onSubmit={async (e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        const input = form.elements.namedItem("pathInput") as HTMLInputElement;
                        const path = input.value.trim();
                        if (path) {
                          await addSearchRoot(path);
                          input.value = "";
                        }
                      }} className="flex gap-2 w-full">
                        <input
                          name="pathInput"
                          type="text"
                          placeholder="e.g. C:\code"
                          className="flex-1 bg-[#121212] text-xs text-foreground placeholder-muted-foreground border border-[#2a2a2a] rounded-md py-2 px-3 focus:outline-none focus:border-white/40"
                        />
                        <Button type="submit" variant="primary" size="sm">
                          <Plus className="w-3.5 h-3.5" /> Add
                        </Button>
                      </form>
                    </div>
                  </div>
                );
              }

              if (isScanningNoItems) {
                return (
                  <div className="w-full text-left flex flex-col min-h-0 flex-1">
                    <div className="grid grid-cols-[40px_160px_1fr_130px_140px] items-center border-b border-[#2a2a2a] text-muted-foreground text-xs uppercase bg-[#121212]/40 font-semibold select-none py-3 px-4 flex-shrink-0">
                      <div className="w-10">
                        <Square className="w-4 h-4 opacity-30" />
                      </div>
                      <div className="pl-2">Project</div>
                      <div className="pl-4">Directory Path</div>
                      <div className="w-full text-right pr-4">Size</div>
                      <div className="w-full text-right pr-4">Last Modified</div>
                    </div>
                    <div className="flex-1 overflow-y-auto max-h-[400px] divide-y divide-[#1e1e1e] relative">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="grid grid-cols-[40px_160px_1fr_130px_140px] items-center border-b border-[#1e1e1e]/60 py-3.5 px-4 animate-pulse">
                          <div className="w-4 h-4 bg-[#1a1a1a] rounded" />
                          <div className="h-3.5 bg-[#1a1a1a] rounded w-24 pl-2" />
                          <div className="h-3.5 bg-[#1a1a1a] rounded w-2/3 pl-4" />
                          <div className="h-3.5 bg-[#1a1a1a] rounded w-16 justify-self-end pr-4" />
                          <div className="h-3.5 bg-[#1a1a1a] rounded w-20 justify-self-end pr-4" />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              }

              if (isWorkspaceClean) {
                return (
                  <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground p-8 space-y-3">
                    <ShieldCheck className="w-12 h-12 text-white" />
                    <div className="text-center max-w-sm">
                      <p className="text-sm font-semibold text-white">Drive is completely clean!</p>
                      <p className="text-xs text-muted-foreground/75 mt-1 font-mono">
                        No node_modules folders detected in your scan locations. Excellent!
                      </p>
                    </div>
                  </div>
                );
              }

              if (isIdleWithRoots) {
                return (
                  <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground p-8 space-y-4">
                    <HardDrive className="w-12 h-12 text-muted-foreground/35" />
                    <div className="text-center max-w-sm">
                      <p className="text-sm font-semibold text-white">Ready for Scanning</p>
                      <p className="text-xs text-muted-foreground/75 mt-1">
                        Start analyzing your local drive to search for old node_modules instances.
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      className="mt-2"
                      onClick={() => startScan()}
                    >
                      <Play className="w-3.5 h-3.5 mr-1" /> Start Full Scan
                    </Button>
                  </div>
                );
              }

              if (isSearchEmpty) {
                return (
                  <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground p-8 space-y-3">
                    <Search className="w-12 h-12 text-muted-foreground/35" />
                    <div className="text-center max-w-sm">
                      <p className="text-sm font-semibold text-white">No matches found</p>
                      <p className="text-xs text-muted-foreground/75 mt-1">
                        No scan matches your filter query or size threshold criteria.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => {
                        setSearchQuery("");
                        setSizeThreshold(null);
                      }}
                    >
                      Reset Search Filters
                    </Button>
                  </div>
                );
              }

              // Fallback generic empty state
              return (
                <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground p-8 space-y-3">
                  <FolderDot className="w-12 h-12 text-muted-foreground/35" />
                  <div className="text-center">
                    <p className="text-sm font-semibold text-white">No node_modules folders available</p>
                    <p className="text-xs text-muted-foreground/70 mt-1">
                      Start scanning or configure directories to see results.
                    </p>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="w-full text-left flex flex-col min-h-0 flex-1">
              {/* Sticky Table Header */}
              <div className="grid grid-cols-[40px_160px_1fr_130px_140px] items-center border-b border-[#2a2a2a] text-muted-foreground text-xs uppercase bg-[#121212]/40 font-semibold select-none py-3 px-4 flex-shrink-0">
                <div className="w-10">
                  <button
                    onClick={handleToggleAll}
                    className="text-muted-foreground hover:text-white transition-colors cursor-pointer focus:outline-none"
                  >
                    {allChecked ? (
                      <CheckSquare className="w-4 h-4 text-white" />
                    ) : someChecked ? (
                      <div className="w-4 h-4 bg-white/10 border border-white/40 rounded flex items-center justify-center">
                        <div className="w-2 h-0.5 bg-white" />
                      </div>
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <div 
                  className="cursor-pointer hover:text-white transition-colors pl-2"
                  onClick={() => setSortBy(sortBy === "name" ? "size-desc" : "name")}
                >
                  <div className="flex items-center gap-1">
                    Project
                    {sortBy === "name" && <ChevronDown className="w-3.5 h-3.5 text-white" />}
                  </div>
                </div>
                <div className="pl-4">Directory Path</div>
                <div 
                  className="w-full text-right cursor-pointer hover:text-white transition-colors pr-4"
                  onClick={() => setSortBy(sortBy === "size-desc" ? "size-asc" : "size-desc")}
                >
                  <div className="flex items-center justify-end gap-1">
                    Size
                    {sortBy === "size-desc" && <ChevronDown className="w-3.5 h-3.5 text-white" />}
                    {sortBy === "size-asc" && <ChevronUp className="w-3.5 h-3.5 text-white" />}
                  </div>
                </div>
                <div 
                  className="w-full text-right cursor-pointer hover:text-white transition-colors pr-4"
                  onClick={() => setSortBy(sortBy === "date" ? "size-desc" : "date")}
                >
                  <div className="flex items-center justify-end gap-1">
                    Last Modified
                    {sortBy === "date" && <ChevronDown className="w-3.5 h-3.5 text-white" />}
                  </div>
                </div>
              </div>

              {/* Scrollable Container */}
              <div 
                ref={parentRef} 
                className="flex-1 overflow-y-auto max-h-[400px] relative scrollbar-thin divide-y divide-[#1e1e1e]"
                style={{ width: "100%" }}
              >
                <div
                  style={{
                    height: `${rowVirtualizer.getTotalSize()}px`,
                    width: "100%",
                    position: "relative",
                  }}
                >
                  {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                    const item = sortedAndFilteredItems[virtualRow.index];
                    return (
                      <div
                        key={item.id}
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          width: "100%",
                          height: `${virtualRow.size}px`,
                          transform: `translateY(${virtualRow.start}px)`,
                        }}
                        className={`grid grid-cols-[40px_160px_1fr_130px_140px] items-center hover:bg-secondary/40 border-b border-[#1e1e1e]/60 transition-colors group cursor-pointer text-xs py-3 px-4 ${
                          item.checked ? "bg-secondary/20" : ""
                        }`}
                        onClick={() => toggleItem(item.id)}
                      >
                        <div className="w-10" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => toggleItem(item.id)}
                            className="text-muted-foreground hover:text-white transition-colors focus:outline-none"
                          >
                            {item.checked ? (
                              <CheckSquare className="w-4 h-4 text-white" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        <div className="font-semibold text-white truncate max-w-[150px] flex items-center gap-2 pl-2">
                          <FileCode className="w-3.5 h-3.5 text-muted-foreground/60 group-hover:text-white transition-colors" />
                          {item.projectName}
                        </div>
                        <div className="font-mono text-muted-foreground/80 group-hover:text-foreground transition-colors select-text truncate pl-4 pr-2">
                          <div className="flex items-center justify-between gap-2 min-w-0">
                            <span className="truncate" title={item.path}>{truncatePath(item.path)}</span>
                            <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1.5 transition-opacity flex-shrink-0">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openInExplorer(item.path);
                                }}
                                className="p-1 rounded text-muted-foreground hover:text-white hover:bg-[#1a1a1a] border border-transparent hover:border-[#2a2a2a] transition-all cursor-pointer"
                                title="Open in Explorer"
                              >
                                <FolderOpen className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono font-semibold text-white pr-4">
                          {item.size === null ? (
                            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-secondary border border-border text-muted-foreground text-3xs font-medium animate-pulse">
                              <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-pulse" />
                              Calculating...
                            </div>
                          ) : (
                            formatBytes(item.size)
                          )}
                        </div>
                        <div className="text-right text-muted-foreground font-mono pr-4">
                          {item.lastModified === null ? (
                            <span className="text-muted-foreground/40 italic">pending...</span>
                          ) : (
                            item.lastModified
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Terminal Log Console */}
      <Card className="border border-border bg-[#000000]">
        <div
          className="px-4 py-2 border-b border-border flex items-center justify-between cursor-pointer select-none bg-[#0a0a0a]"
          onClick={() => setShowConsole(!showConsole)}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <Terminal className="w-3.5 h-3.5 text-white" />
            Sweeper STDOUT Terminal Output
            {logs.length > 0 && (
              <span className="bg-secondary px-1.5 py-0.5 rounded text-2xs font-mono font-normal text-white">
                {logs.length} entries
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {logs.length > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  clearLogs();
                }}
                className="text-2xs text-muted-foreground hover:text-white transition-colors mr-2 px-1 py-0.5 bg-secondary border border-border rounded"
              >
                Clear Output
              </button>
            )}
            {showConsole ? (
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
            )}
          </div>
        </div>

        {showConsole && (
          <div className="p-3 bg-[#000000] h-[150px] overflow-y-auto font-mono text-2xs leading-relaxed space-y-1.5 border-t border-border/40">
            {logs.length === 0 ? (
              <div className="text-muted-foreground/45 italic flex items-center justify-center h-full">
                Console empty. Scanning will pipe stdout here...
              </div>
            ) : (
              logs.map((log, idx) => (
                <div key={idx} className={getLogColor(log)}>
                  <span className="text-muted-foreground/50 select-none mr-2 font-mono">{`[${idx + 1}]`}</span>
                  {log}
                </div>
              ))
            )}
            <div ref={terminalEndRef} />
          </div>
        )}
      </Card>
    </div>
  );
};
