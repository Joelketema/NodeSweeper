import React from "react";
import { cn } from "@/lib/utils";

export interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number; // 0 to 100
  animated?: boolean;
}

export const Progress: React.FC<ProgressProps> = ({
  className,
  value,
  animated = false,
  ...props
}) => {
  const boundedValue = Math.min(100, Math.max(0, value));

  return (
    <div
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-full bg-[#111115] border border-border/50",
        className
      )}
      {...props}
    >
      <div
        className={cn(
          "h-full w-full flex-1 bg-gradient-to-r from-indigo-500 to-indigo-600 transition-all duration-300 ease-out shadow-glow",
          {
            "animate-pulse-glow": animated && boundedValue > 0 && boundedValue < 100,
          }
        )}
        style={{ transform: `translateX(-${100 - boundedValue}%)` }}
      />
    </div>
  );
};
