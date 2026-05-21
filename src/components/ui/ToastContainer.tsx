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
          bg: "bg-emerald-500/10 border-emerald-500/30 text-emerald-400",
          icon: <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />,
        };
      case "error":
        return {
          bg: "bg-red-500/10 border-red-500/30 text-red-400",
          icon: <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />,
        };
      case "warning":
        return {
          bg: "bg-amber-500/10 border-amber-500/30 text-amber-400",
          icon: <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />,
        };
      case "info":
      default:
        return {
          bg: "bg-indigo-500/10 border-indigo-500/30 text-indigo-400",
          icon: <Info className="w-4 h-4 text-indigo-400 flex-shrink-0" />,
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
            className={`pointer-events-auto flex items-start justify-between gap-3 p-3.5 rounded-lg border backdrop-blur-md shadow-2xl transition-all duration-300 transform translate-y-0 scale-100 bg-[#0d0d12]/90 ${bg} animate-in fade-in slide-in-from-bottom-5 duration-200`}
            role="alert"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="mt-0.5">{icon}</div>
              <p className="text-2xs font-medium leading-relaxed break-words font-sans text-white/95">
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
