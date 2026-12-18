import type { LucideIcon } from "lucide-react";
import { ChartColumn } from "lucide-react";

interface WidgetEmptyProps {
    icon?: LucideIcon;
    text?: string;
}

export default function WidgetEmpty({ icon: Icon = ChartColumn, text = "لا توجد بيانات" }: WidgetEmptyProps) {
    return (
        <div className="flex h-full flex-col items-center justify-center gap-3 text-body-sm text-fg-muted">
            <span className="flex size-12 items-center justify-center rounded-full bg-subtle text-fg-secondary">
                <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            </span>
            {text}
        </div>
    );
}
