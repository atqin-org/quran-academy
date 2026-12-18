import * as React from "react";
import { cn } from "@/lib/utils";

interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    active?: boolean;
    count?: number;
}

/** Pill used to filter a list or pick one of a few values. */
const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(
    ({ active = false, count, className, children, type = "button", ...props }, ref) => (
        <button
            ref={ref}
            type={type}
            aria-pressed={active}
            className={cn(
                "inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-body-sm font-medium transition-colors duration-instant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:border-transparent disabled:bg-disabled disabled:text-disabled-foreground",
                active
                    ? "border-primary bg-primary text-primary-foreground hover:bg-primary-hover"
                    : "bg-card text-foreground hover:bg-accent",
                className
            )}
            {...props}
        >
            {children}
            {count !== undefined && (
                <span
                    className={cn(
                        "rounded-full px-1.5 text-body-xs",
                        active ? "bg-primary-hover" : "bg-subtle text-fg-secondary"
                    )}
                >
                    {count}
                </span>
            )}
        </button>
    )
);
Chip.displayName = "Chip";

export default Chip;
