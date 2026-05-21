import React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "destructive" | "premium";
  size?: "sm" | "md" | "lg" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "secondary", size = "md", children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center rounded-md font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
          // Variants
          variant === "primary" && "bg-white text-black hover:bg-[#eaeaea]",
          variant === "secondary" && "bg-[#121212] border border-[#2a2a2a] hover:bg-[#1a1a1a] text-white",
          variant === "outline" && "bg-transparent border border-[#2a2a2a] hover:bg-[#121212] text-white",
          variant === "ghost" && "hover:bg-[#121212] hover:text-white text-[#888888]",
          variant === "destructive" && "bg-red-600 text-white hover:bg-red-700",
          variant === "premium" && "bg-white text-black hover:bg-[#eaeaea]",
          // Sizes
          {
            "h-8 px-3 text-xs gap-1.5": size === "sm",
            "h-10 px-4 text-sm gap-2": size === "md",
            "h-12 px-6 text-base gap-2": size === "lg",
            "h-9 w-9 p-0": size === "icon",
          },
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
