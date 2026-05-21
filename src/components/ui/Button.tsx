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
          "inline-flex items-center justify-center rounded-md font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
          // Variants
          {
            "bg-primary text-primary-foreground hover:bg-primary/90 shadow-glow hover:shadow-indigo-500/25":
              variant === "primary",
            "bg-[#151518] border border-[#222227] hover:bg-[#1d1d24] text-foreground":
              variant === "secondary",
            "bg-transparent border border-[#222227] hover:bg-[#151518] text-foreground":
              variant === "outline",
            "hover:bg-[#151518] hover:text-foreground text-muted-foreground":
              variant === "ghost",
            "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-glow-red hover:shadow-red-500/25":
              variant === "destructive",
            "bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white hover:opacity-90 shadow-glow":
              variant === "premium",
          },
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
