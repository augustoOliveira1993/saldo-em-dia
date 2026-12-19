"use client";

import { cn } from "@/lib/utils";

export function FilterTabs<Value extends string>({
  label,
  options,
  value,
  onValueChange,
}: {
  label: string;
  options: readonly { value: Value; label: string; count?: number }[];
  value: Value;
  onValueChange: (value: Value) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onValueChange(option.value)}
          className={cn(
            "min-h-11 rounded-md border px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === option.value
              ? "border-primary/30 bg-accent text-primary"
              : "border-transparent text-muted-foreground hover:bg-muted",
          )}
        >
          <span className="text-sm font-medium">
            {option.label}
            {option.count === undefined ? null : (
              <span className="font-normal"> {option.count}</span>
            )}
          </span>
        </button>
      ))}
    </div>
  );
}
