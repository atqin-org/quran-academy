import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
    value: T;
    label: ReactNode;
    disabled?: boolean;
}

interface SegmentedProps<T extends string> {
    value: T;
    onValueChange: (value: T) => void;
    options: SegmentedOption<T>[];
    /** Names the group for screen readers. */
    label: string;
    className?: string;
}

/** Two to four choices on one track; the chosen one is raised. */
export default function Segmented<T extends string>({
    value,
    onValueChange,
    options,
    label,
    className,
}: SegmentedProps<T>) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            className={cn("flex h-11 w-full gap-1 rounded-lg bg-muted p-1", className)}
        >
            {options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={option.value === value}
                    disabled={option.disabled}
                    onClick={() => onValueChange(option.value)}
                    className={cn(
                        "flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:text-disabled-foreground",
                        option.value === value
                            ? "bg-card text-foreground shadow-low dark:bg-subtle-strong"
                            : "text-fg-muted hover:text-foreground"
                    )}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}
