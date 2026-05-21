import React, { useState, useEffect, useRef } from "react";
import { useScannerStore } from "@/store/useScannerStore";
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
  ChevronUp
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
    clearLogs
  } = useScannerStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [showConsole, setShowConsole] = useState(true);
  const terminalEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll terminal logs
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs]);

  const activeItems = items.filter(item => !item.deleted);
  const selectedItems = activeItems.filter(item => item.checked);
  
  const filteredItems = activeItems.filter(
    item =>
      item.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.path.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const allChecked = filteredItems.length > 0 && filteredItems.every(i => i.checked);
  const someChecked = filteredItems.length > 0 && filteredItems.some(i => i.checked) && !allChecked;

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
    if (log.startsWith("[SUCCESS]")) return "text-emerald-400 font-semibold";
    if (log.startsWith("[FOUND]")) return "text-indigo-400 font-medium";
    if (log.startsWith("[EXCLUDED]")) return "text-amber-500/80";
    if (log.startsWith("[DELETING]")) return "text-red-400";
    if (log.startsWith("[SYSTEM]")) return "text-blue-400";
    if (log.startsWith("[DRY-RUN]")) return "text-purple-400";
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
              <Badge variant="purple" className="h-5">DRY RUN ACTIVE</Badge>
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
        <Card className="border-indigo-500/20 bg-indigo-500/5 animate-pulse-glow">
          <CardContent className="p-4 flex flex-col space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-indigo-400 font-semibold uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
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
        <Card className="hover:border-indigo-500/30 transition-all duration-300">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-2.5 rounded-lg bg-indigo-500/10 text-indigo-400">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xs text-muted-foreground uppercase font-bold tracking-wider">Reclaimable</p>
              <h3 className="text-lg font-extrabold text-white font-mono mt-0.5">
                {formatBytes(stats.spaceReclaimable)}
              </h3>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:border-emerald-500/30 transition-all duration-300">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xs text-muted-foreground uppercase font-bold tracking-wider">Storage Cleaned</p>
              <h3 className="text-lg font-extrabold text-white font-mono mt-0.5">
                {formatBytes(stats.spaceCleaned)}
              </h3>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:border-blue-500/30 transition-all duration-300">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-400">
              <FolderDot className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xs text-muted-foreground uppercase font-bold tracking-wider">Folders Scanned</p>
              <h3 className="text-lg font-extrabold text-white font-mono mt-0.5">
                {stats.totalFoldersScanned}
              </h3>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:border-purple-500/30 transition-all duration-300">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-2.5 rounded-lg bg-purple-500/10 text-purple-400">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xs text-muted-foreground uppercase font-bold tracking-wider">Duration</p>
              <h3 className="text-lg font-extrabold text-white font-mono mt-0.5">
                {formatDuration(stats.elapsedTime)}
              </h3>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main List Section */}
      <Card className="flex-1 flex flex-col min-h-[300px]">
        <div className="p-4 border-b border-border/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search */}
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Filter by project or path..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#151518] text-sm text-foreground placeholder-muted-foreground border border-border/80 rounded-md py-2 pl-9 pr-4 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50"
            />
          </div>

          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <div>
              Total: <span className="text-white font-mono font-semibold">{activeItems.length}</span> projects
            </div>
            <div>
              Checked: <span className="text-indigo-400 font-mono font-semibold">{selectedItems.length}</span> selected
            </div>
          </div>
        </div>

        {/* Directory List Table */}
        <div className="flex-1 overflow-y-auto max-h-[400px]">
          {filteredItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground p-8 space-y-3">
              <FolderDot className="w-12 h-12 text-muted-foreground/35" />
              <div className="text-center">
                <p className="text-sm font-semibold">No node_modules folders available</p>
                <p className="text-xs text-muted-foreground/70 mt-1">
                  {status === "idle"
                    ? "Click 'Start Full Scan' above to scan your local drive paths."
                    : "No search results match your criteria."}
                </p>
              </div>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border/40 text-muted-foreground text-xs uppercase bg-[#0d0d11]/40 font-semibold">
                  <th className="py-3 px-4 w-10">
                    <button
                      onClick={handleToggleAll}
                      className="text-muted-foreground hover:text-white transition-colors"
                    >
                      {allChecked ? (
                        <CheckSquare className="w-4 h-4 text-indigo-400" />
                      ) : someChecked ? (
                        <div className="w-4 h-4 bg-indigo-500/20 border border-indigo-500/50 rounded flex items-center justify-center">
                          <div className="w-2 h-0.5 bg-indigo-400" />
                        </div>
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  </th>
                  <th className="py-3 px-2">Project</th>
                  <th className="py-3 px-4">Directory Path</th>
                  <th className="py-3 px-4 w-28 text-right">Size</th>
                  <th className="py-3 px-4 w-28 text-right">Last Modified</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs">
                {filteredItems.map((item) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-[#151518]/50 transition-colors group cursor-pointer ${
                      item.checked ? "bg-indigo-500/5" : ""
                    }`}
                    onClick={() => toggleItem(item.id)}
                  >
                    <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => toggleItem(item.id)}
                        className="text-muted-foreground hover:text-white transition-colors"
                      >
                        {item.checked ? (
                          <CheckSquare className="w-4 h-4 text-indigo-400" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-2 font-semibold text-white max-w-[120px] truncate">
                      <div className="flex items-center gap-2">
                        <FileCode className="w-3.5 h-3.5 text-muted-foreground/60 group-hover:text-indigo-400 transition-colors" />
                        {item.projectName}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-muted-foreground/80 group-hover:text-foreground transition-colors select-text">
                      {truncatePath(item.path)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-white">
                      {item.size === null ? (
                        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-indigo-400 text-3xs font-medium animate-pulse">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-ping" />
                          Calculating...
                        </div>
                      ) : (
                        formatBytes(item.size)
                      )}
                    </td>
                    <td className="py-3 px-4 text-right text-muted-foreground font-mono">
                      {item.lastModified === null ? (
                        <span className="text-muted-foreground/40 italic">pending...</span>
                      ) : (
                        item.lastModified
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Terminal Log Console */}
      <Card className="border border-border/80 bg-[#060608]">
        <div
          className="px-4 py-2 border-b border-border/40 flex items-center justify-between cursor-pointer select-none bg-[#0a0a0d]"
          onClick={() => setShowConsole(!showConsole)}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#a1a1aa]">
            <Terminal className="w-3.5 h-3.5 text-indigo-400" />
            Sweeper STDOUT Terminal Output
            {logs.length > 0 && (
              <span className="bg-[#18181b] px-1.5 py-0.5 rounded text-2xs font-mono font-normal">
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
                className="text-2xs text-muted-foreground hover:text-white transition-colors mr-2 px-1 py-0.5 bg-[#131317] border border-[#222227] rounded"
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
          <div className="p-3 bg-[#050507] h-[150px] overflow-y-auto font-mono text-2xs leading-relaxed space-y-1.5">
            {logs.length === 0 ? (
              <div className="text-muted-foreground/45 italic flex items-center justify-center h-full">
                Console empty. Scanning will pipe stdout here...
              </div>
            ) : (
              logs.map((log, idx) => (
                <div key={idx} className={getLogColor(log)}>
                  <span className="text-[#43434d] select-none mr-2 font-mono">{`[${idx + 1}]`}</span>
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
