import React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "neutral" | "success" | "warning" | "danger" | "info" | "purple";
}

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant = "neutral",
  children,
  ...props
}) => {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-semibold select-none border tracking-wide transition-colors",
        {
          "bg-[#151518] text-[#a1a1aa] border-[#222227]": variant === "neutral",
          "bg-emerald-500/10 text-emerald-400 border-emerald-500/20": variant === "success",
          "bg-amber-500/10 text-amber-400 border-amber-500/20": variant === "warning",
          "bg-red-500/10 text-red-400 border-red-500/20": variant === "danger",
          "bg-blue-500/10 text-blue-400 border-blue-500/20": variant === "info",
          "bg-indigo-500/10 text-indigo-400 border-indigo-500/20": variant === "purple",
        },
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
};
