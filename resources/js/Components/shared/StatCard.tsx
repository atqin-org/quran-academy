import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatCardProps {
    label: string;
    value: ReactNode;
    icon?: LucideIcon;
    /** Text colour class for the number, e.g. `text-danger-fg`. */
    tone?: string;
    hint?: ReactNode;
    className?: string;
}

export default function StatCard({ label, value, icon: Icon, tone, hint, className }: StatCardProps) {
    return (
        <div className={cn("flex flex-col gap-1 rounded-xl bg-subtle p-4", className)}>
            <div className="flex items-center gap-2 text-body-sm text-fg-muted">
                {Icon && <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />}
                {label}
            </div>
            <div className={cn("font-display text-num-lg font-bold", tone)}>{value}</div>
            {hint && <div className="text-body-xs text-fg-muted">{hint}</div>}
        </div>
    );
}
