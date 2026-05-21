import React from "react";
import { useScannerStore } from "@/store/useScannerStore";
import {
  CheckCircle,
  XCircle,
  AlertTriangle,
  Info,
  X
} from "lucide-react";

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useScannerStore();

  if (toasts.length === 0) return null;

  const getToastStyles = (type: string) => {
    switch (type) {
      case "success":
        return {
          bg: "border-border bg-[#0c0c0c] text-white",
          icon: <CheckCircle className="w-4 h-4 text-white flex-shrink-0" />,
        };
      case "error":
        return {
          bg: "border-red-950 bg-[#0c0c0c] text-red-400",
          icon: <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />,
        };
      case "warning":
        return {
          bg: "border-border bg-[#0c0c0c] text-white",
          icon: <AlertTriangle className="w-4 h-4 text-muted-foreground flex-shrink-0" />,
        };
      case "info":
      default:
        return {
          bg: "border-border bg-[#0c0c0c] text-white",
          icon: <Info className="w-4 h-4 text-white flex-shrink-0" />,
        };
    }
  };

  return (
    <div className="fixed bottom-8 right-8 z-50 flex flex-col gap-2.5 max-w-sm w-80 font-sans pointer-events-none select-none">
      {toasts.map((toast) => {
        const { bg, icon } = getToastStyles(toast.type);

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start justify-between gap-3 p-3 rounded-md border shadow-lg bg-[#0c0c0c] ${bg} animate-in fade-in slide-in-from-bottom-5 duration-200`}
            role="alert"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="mt-0.5">{icon}</div>
              <p className="text-2xs font-medium leading-relaxed break-words font-sans text-white">
                {toast.message}
              </p>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-white/40 hover:text-white transition-colors focus:outline-none p-0.5 rounded hover:bg-white/5 flex-shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
