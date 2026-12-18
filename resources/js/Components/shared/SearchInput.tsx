import * as React from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface SearchInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
    value: string;
    onValueChange: (value: string) => void;
}

const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
    ({ value, onValueChange, className, placeholder = "ابحث...", ...props }, ref) => (
        <div className={cn("relative w-full sm:w-72", className)}>
            <Search
                className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
                aria-hidden
            />
            <input
                ref={ref}
                type="text"
                role="searchbox"
                aria-label={placeholder}
                value={value}
                onChange={(event) => onValueChange(event.target.value)}
                placeholder={placeholder}
                className="h-11 w-full rounded-full border border-transparent bg-subtle pe-10 ps-11 text-sm text-foreground placeholder:text-fg-subtle focus:border-ring focus:bg-card focus:outline-none focus:ring-1 focus:ring-ring"
                {...props}
            />
            {value !== "" && (
                <button
                    type="button"
                    onClick={() => onValueChange("")}
                    aria-label="مسح البحث"
                    className="absolute end-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-fg-muted hover:bg-subtle-strong hover:text-foreground"
                >
                    <X className="h-3.5 w-3.5" />
                </button>
            )}
        </div>
    )
);
SearchInput.displayName = "SearchInput";

export default SearchInput;
