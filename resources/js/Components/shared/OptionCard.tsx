import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface OptionCardProps {
    /** Shared by the cards of one group. */
    name: string;
    value: string;
    checked: boolean;
    onSelect: () => void;
    label: string;
    description?: string;
    icon?: LucideIcon;
}

/** Radio button as a full-width card; the whole card is the target. */
export default function OptionCard({
    name,
    value,
    checked,
    onSelect,
    label,
    description,
    icon: Icon,
}: OptionCardProps) {
    return (
        <label
            className={cn(
                "relative flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                checked ? "border-primary bg-subtle" : "hover:bg-canvas dark:hover:bg-subtle"
            )}
        >
            {Icon && <Icon className="h-5 w-5 shrink-0 text-fg-secondary" strokeWidth={1.75} aria-hidden />}
            <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{label}</span>
                {description && <span className="block text-body-xs text-fg-muted">{description}</span>}
            </span>
            <input
                type="radio"
                name={name}
                value={value}
                checked={checked}
                onChange={onSelect}
                className="sr-only"
            />
            <span
                aria-hidden
                className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                    checked ? "border-primary" : "border-border-strong"
                )}
            >
                {checked && <span className="size-2.5 rounded-full bg-primary" />}
            </span>
        </label>
    );
}
