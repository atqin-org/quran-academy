import { Fragment } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface StepperProps {
    steps: string[];
    /** Index of the current step. */
    current: number;
    /** Called for a finished step, so the user can go back to it. */
    onStepClick?: (index: number) => void;
}

export default function Stepper({ steps, current, onStepClick }: StepperProps) {
    return (
        <ol className="flex items-center gap-3 rounded-xl bg-subtle px-4 py-2">
            {steps.map((step, index) => {
                const done = index < current;
                const active = index === current;

                return (
                    <Fragment key={step}>
                        {index > 0 && (
                            <li
                                aria-hidden
                                className={cn(
                                    "h-0.5 flex-1 rounded-full",
                                    index <= current ? "bg-primary" : "bg-border-strong"
                                )}
                            />
                        )}
                        <li aria-current={active ? "step" : undefined}>
                            <button
                                type="button"
                                disabled={!done || !onStepClick}
                                onClick={() => onStepClick?.(index)}
                                className={cn(
                                    "flex min-h-9 items-center gap-2 rounded-md text-body-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    done || active ? "text-foreground" : "text-fg-subtle"
                                )}
                            >
                                <span
                                    className={cn(
                                        "flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                                        done || active ? "border-primary" : "border-border-strong",
                                        done && "bg-primary text-primary-foreground"
                                    )}
                                >
                                    {done && <Check className="h-3 w-3" strokeWidth={3} aria-hidden />}
                                    {active && <span className="size-2 rounded-full bg-primary" />}
                                </span>
                                <span className={cn(!active && "hidden sm:inline")}>{step}</span>
                            </button>
                        </li>
                    </Fragment>
                );
            })}
        </ol>
    );
}
