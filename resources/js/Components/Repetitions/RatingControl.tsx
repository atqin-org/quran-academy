import { RATING, RATINGS } from "@/lib/domain";
import { cn } from "@/lib/utils";
import type { Rating } from "./types";

interface Props {
    value: Rating | null;
    onChange: (value: Rating | null) => void;
    disabled?: boolean;
}

/** The five ratings, best first. Choosing the current one again clears it. */
export default function RatingControl({ value, onChange, disabled }: Props) {
    return (
        <div role="group" aria-label="التقييم" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {RATINGS.map((rating) => {
                const active = value === rating;
                return (
                    <button
                        key={rating}
                        type="button"
                        aria-pressed={active}
                        disabled={disabled}
                        onClick={() => onChange(active ? null : rating)}
                        className={cn(
                            "h-11 whitespace-nowrap rounded-lg border px-2 text-sm font-medium transition-colors duration-instant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
                            active ? "border-ring bg-subtle ring-1 ring-ring" : "bg-card hover:bg-accent"
                        )}
                    >
                        {RATING[rating].label}
                    </button>
                );
            })}
        </div>
    );
}
