import React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "neutral" | "success" | "warning" | "danger" | "info" | "purple" | "secondary";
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
        "inline-flex items-center rounded px-2 py-0.5 text-2xs font-semibold select-none border tracking-wide transition-colors",
        variant === "neutral" && "bg-[#121212] text-[#888888] border-[#2a2a2a]",
        variant === "success" && "bg-[#121212] text-[#eaeaea] border-[#2a2a2a]",
        variant === "warning" && "bg-[#121212] text-[#a1a1a1] border-[#2a2a2a]",
        variant === "danger" && "bg-[#201010] text-[#ff5555] border-[#402020]",
        variant === "info" && "bg-[#121212] text-[#a1a1a1] border-[#2a2a2a]",
        variant === "purple" && "bg-[#121212] text-white border-[#2a2a2a]",
        variant === "secondary" && "bg-[#161616] text-[#888888] border-[#2a2a2a]",
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
};
