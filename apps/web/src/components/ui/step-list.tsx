import { cn } from "@/lib/utils";

/** `current` começa em 1. */
export function StepList({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol aria-label="Etapas" className="flex gap-2">
      {steps.map((step, index) => (
        <li
          key={step}
          aria-current={index + 1 === current ? "step" : undefined}
          className={cn(
            "flex-1 text-xs leading-5 sm:text-sm",
            index + 1 === current ? "font-semibold" : "text-muted-foreground",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "mb-2.5 block h-[3px] rounded-full",
              index + 1 <= current ? "bg-primary" : "bg-border",
            )}
          />
          {index + 1}. {step}
        </li>
      ))}
    </ol>
  );
}
