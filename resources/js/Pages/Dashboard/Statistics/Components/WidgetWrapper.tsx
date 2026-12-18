import { ReactNode } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { EyeOff, GripVertical, MoreVertical, type LucideIcon } from "lucide-react";
import { Button } from "@/Components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Widget } from "@/types";

import { ACCENT, type Accent } from "@/lib/domain";
interface WidgetWrapperProps {
    widget: Widget;
    title: string;
    icon: LucideIcon;
    accent: Accent;
    children: ReactNode;
    onToggleVisibility: (id: string) => void;
    isLoading: boolean;
    menuItems?: ReactNode;
}

export default function WidgetWrapper({
    widget,
    title,
    icon: Icon,
    accent,
    children,
    onToggleVisibility,
    isLoading,
    menuItems,
}: WidgetWrapperProps) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: widget.id });

    return (
        <section
            ref={setNodeRef}
            style={{ transform: CSS.Transform.toString(transform), transition }}
            className={cn(
                "flex h-[300px] flex-col gap-3 rounded-xl border bg-card p-5",
                isDragging && "relative z-50 opacity-80 shadow-float ring-2 ring-ring",
                isLoading && "animate-pulse"
            )}
        >
            <div className="flex items-center gap-1">
                <span
                    className={cn("me-2 flex size-8 shrink-0 items-center justify-center rounded-lg", ACCENT[accent].chip)}
                >
                    <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                </span>
                <h2 className="min-w-0 flex-1 truncate text-h4 font-bold">{title}</h2>
                <button
                    type="button"
                    {...attributes}
                    {...listeners}
                    aria-label={`تغيير مكان ${title}`}
                    title="اسحب لتغيير المكان"
                    className="flex size-9 cursor-grab touch-none items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
                >
                    <GripVertical className="h-4 w-4" />
                </button>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-9" aria-label={`خيارات ${title}`}>
                            <MoreVertical className="h-4 w-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        {menuItems && (
                            <>
                                {menuItems}
                                <DropdownMenuSeparator />
                            </>
                        )}
                        <DropdownMenuItem onSelect={() => onToggleVisibility(widget.id)}>
                            <EyeOff className="h-4 w-4 text-fg-muted" />
                            إخفاء
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
            <div className="scrollbar-wraper min-h-0 flex-1 overflow-auto">{children}</div>
        </section>
    );
}
