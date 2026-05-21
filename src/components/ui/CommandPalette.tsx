import React, { useState, useEffect, useRef, useCallback } from "react";
import { useScannerStore } from "@/store/useScannerStore";
import { useAppStore } from "@/store/useAppStore";
import {
  Play,
  FolderPlus,
  ArrowUpDown,
  Trash2,
  Settings2,
  ShieldAlert,
  Activity,
  RotateCcw,
  ToggleLeft,
  Recycle,
  Command,
} from "lucide-react";

type Tab = "dashboard" | "exclusions" | "settings";

interface CommandItem {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  action: () => void;
  keywords: string[];
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  setActiveTab: (tab: Tab) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  setActiveTab,
}) => {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const {
    startScan,
    resetScan,
    triggerSweepConfirm,
    items,
    settings,
    updateSettings,
  } = useScannerStore();

  const commands: CommandItem[] = [
    {
      id: "scan-all",
      label: "Scan All Directories",
      description: "Start a full filesystem scan",
      icon: <Play className="w-4 h-4" />,
      action: () => { startScan(); onClose(); },
      keywords: ["scan", "start", "run", "search", "find"],
    },
    {
      id: "add-dir",
      label: "Add Directory",
      description: "Go to settings to add a scan directory",
      icon: <FolderPlus className="w-4 h-4" />,
      action: () => { setActiveTab("settings"); onClose(); },
      keywords: ["add", "directory", "folder", "path", "new"],
    },
    {
      id: "sort-size-desc",
      label: "Sort by Size (Largest First)",
      description: "Sort results by size, descending",
      icon: <ArrowUpDown className="w-4 h-4" />,
      action: () => { useAppStore.getState().setDefaultSort("size-desc"); onClose(); },
      keywords: ["sort", "size", "largest", "big"],
    },
    {
      id: "sort-size-asc",
      label: "Sort by Size (Smallest First)",
      description: "Sort results by size, ascending",
      icon: <ArrowUpDown className="w-4 h-4" />,
      action: () => { useAppStore.getState().setDefaultSort("size-asc"); onClose(); },
      keywords: ["sort", "size", "smallest", "small"],
    },
    {
      id: "sort-date",
      label: "Sort by Date",
      description: "Sort by last modified date",
      icon: <ArrowUpDown className="w-4 h-4" />,
      action: () => { useAppStore.getState().setDefaultSort("date"); onClose(); },
      keywords: ["sort", "date", "modified", "time", "recent"],
    },
    {
      id: "sort-name",
      label: "Sort by Name",
      description: "Sort alphabetically by project name",
      icon: <ArrowUpDown className="w-4 h-4" />,
      action: () => { useAppStore.getState().setDefaultSort("name"); onClose(); },
      keywords: ["sort", "name", "alphabetical", "alpha"],
    },
    {
      id: "delete",
      label: "Delete Selected",
      description: `Delete ${items.filter(i => i.checked && !i.deleted).length} selected folders`,
      icon: <Trash2 className="w-4 h-4" />,
      action: () => { triggerSweepConfirm(); onClose(); },
      keywords: ["delete", "remove", "sweep", "clean"],
    },
    {
      id: "open-dashboard",
      label: "Open Dashboard",
      description: "Go to the scan dashboard",
      icon: <Activity className="w-4 h-4" />,
      action: () => { setActiveTab("dashboard"); onClose(); },
      keywords: ["dashboard", "home", "main", "scan"],
    },
    {
      id: "open-exclusions",
      label: "Open Exclusion Rules",
      description: "Manage exclusion patterns",
      icon: <ShieldAlert className="w-4 h-4" />,
      action: () => { setActiveTab("exclusions"); onClose(); },
      keywords: ["exclusions", "rules", "ignore", "exclude"],
    },
    {
      id: "open-settings",
      label: "Open Settings",
      description: "Configure preferences",
      icon: <Settings2 className="w-4 h-4" />,
      action: () => { setActiveTab("settings"); onClose(); },
      keywords: ["settings", "preferences", "config", "options"],
    },
    {
      id: "reset",
      label: "Reset Scan",
      description: "Clear all scan results",
      icon: <RotateCcw className="w-4 h-4" />,
      action: () => { resetScan(); onClose(); },
      keywords: ["reset", "clear", "new"],
    },
    {
      id: "toggle-dryrun",
      label: `${settings.dryRun ? "Disable" : "Enable"} Dry Run`,
      description: "Toggle simulation mode",
      icon: <ToggleLeft className="w-4 h-4" />,
      action: () => { updateSettings({ dryRun: !settings.dryRun }); onClose(); },
      keywords: ["dry", "run", "simulate", "toggle", "test"],
    },
    {
      id: "toggle-recycle",
      label: `${settings.moveToRecycleBin ? "Disable" : "Enable"} Recycle Bin`,
      description: "Toggle move to recycle bin",
      icon: <Recycle className="w-4 h-4" />,
      action: () => { updateSettings({ moveToRecycleBin: !settings.moveToRecycleBin }); onClose(); },
      keywords: ["recycle", "bin", "trash", "toggle"],
    },
  ];

  const filteredCommands = query.trim()
    ? commands.filter((cmd) => {
        const q = query.toLowerCase();
        return (
          cmd.label.toLowerCase().includes(q) ||
          cmd.description.toLowerCase().includes(q) ||
          cmd.keywords.some((k) => k.includes(q))
        );
      })
    : commands;

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Scroll selected item into view
  useEffect(() => {
    if (listRef.current) {
      const selected = listRef.current.children[selectedIndex] as HTMLElement;
      if (selected) {
        selected.scrollIntoView({ block: "nearest" });
      }
    }
  }, [selectedIndex]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, filteredCommands.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (filteredCommands[selectedIndex]) {
          filteredCommands[selectedIndex].action();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    },
    [filteredCommands, selectedIndex, onClose]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh] bg-black/60"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#0c0c0c] border border-[#2a2a2a] rounded-lg overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#1a1a1a]">
          <Command className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Type a command..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-sm text-white placeholder-muted-foreground focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded border border-[#2a2a2a] bg-[#161616] text-muted-foreground text-3xs font-mono">
            ESC
          </kbd>
        </div>

        {/* Command list */}
        <div ref={listRef} className="max-h-[320px] overflow-y-auto py-1">
          {filteredCommands.length === 0 ? (
            <div className="px-4 py-8 text-center text-muted-foreground text-xs">
              No commands matching "{query}"
            </div>
          ) : (
            filteredCommands.map((cmd, i) => (
              <button
                key={cmd.id}
                onClick={cmd.action}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                  i === selectedIndex
                    ? "bg-[#1a1a1a] text-white"
                    : "text-muted-foreground hover:bg-[#121212] hover:text-white"
                }`}
              >
                <div className={`flex-shrink-0 ${i === selectedIndex ? "text-white" : "text-muted-foreground"}`}>
                  {cmd.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{cmd.label}</p>
                  <p className="text-2xs text-muted-foreground truncate">{cmd.description}</p>
                </div>
                {i === selectedIndex && (
                  <kbd className="px-1.5 py-0.5 rounded border border-[#2a2a2a] bg-[#161616] text-muted-foreground text-3xs font-mono flex-shrink-0">
                    ↵
                  </kbd>
                )}
              </button>
            ))
          )}
        </div>

        {/* Footer hint */}
        <div className="px-4 py-2 border-t border-[#1a1a1a] flex items-center justify-between text-3xs text-muted-foreground">
          <span>↑↓ Navigate</span>
          <span>↵ Execute</span>
          <span>ESC Close</span>
        </div>
      </div>
    </div>
  );
};
