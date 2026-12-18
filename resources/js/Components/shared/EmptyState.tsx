import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
    icon: LucideIcon;
    title: string;
    /** What happens next, or what to try. */
    description?: ReactNode;
    action?: ReactNode;
    className?: string;
}

export default function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
    return (
        <div className={cn("flex flex-col items-center gap-2 px-6 py-12 text-center", className)}>
            <span className="mb-2 flex size-14 items-center justify-center rounded-full bg-subtle text-fg-secondary">
                <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden />
            </span>
            <h3 className="text-h4 font-bold">{title}</h3>
            {description && <p className="max-w-md text-body-md text-fg-muted">{description}</p>}
            {action && <div className="mt-3">{action}</div>}
        </div>
    );
}
