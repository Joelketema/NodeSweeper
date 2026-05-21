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
        "relative h-2 w-full overflow-hidden rounded bg-[#161616] border border-border",
        className
      )}
      {...props}
    >
      <div
        className={cn(
          "h-full w-full flex-1 bg-white transition-all duration-300 ease-out"
        )}
        style={{ transform: `translateX(-${100 - boundedValue}%)` }}
      />
    </div>
  );
};
