import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** One label and value inside a `<dl>`. */
export function DetailRow({
    label,
    children,
    className,
}: {
    label: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn("flex items-baseline justify-between gap-4 text-sm", className)}>
            <dt className="shrink-0 text-fg-muted">{label}</dt>
            <dd className="min-w-0 break-words text-end font-semibold">{children || "-"}</dd>
        </div>
    );
}

export function DetailList({ children, className }: { children: ReactNode; className?: string }) {
    return <dl className={cn("flex flex-col gap-3", className)}>{children}</dl>;
}
