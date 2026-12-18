import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionCardProps {
    title?: ReactNode;
    description?: ReactNode;
    action?: ReactNode;
    children: ReactNode;
    className?: string;
}

/** Bordered card with a serif title: the building block of forms and detail pages. */
export default function SectionCard({ title, description, action, children, className }: SectionCardProps) {
    return (
        <section className={cn("flex flex-col gap-5 rounded-xl border bg-card p-5", className)}>
            {(title || action) && (
                <div className="flex items-start justify-between gap-3">
                    <div>
                        {title && <h2 className="text-h4 font-bold">{title}</h2>}
                        {description && <p className="text-body-sm text-fg-muted">{description}</p>}
                    </div>
                    {action}
                </div>
            )}
            {children}
        </section>
    );
}
