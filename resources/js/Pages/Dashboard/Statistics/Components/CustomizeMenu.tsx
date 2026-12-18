import { ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import { Widget } from "@/types";
import { getWidgetDefinition } from "./WidgetRegistry";

interface CustomizeMenuProps {
    widgets: Widget[];
    onToggle: (id: string) => void;
    onReset: () => void;
    children: ReactNode;
}

/** Choose which widgets are shown, or go back to the default layout. */
export default function CustomizeMenu({ widgets, onToggle, onReset, children }: CustomizeMenuProps) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel>المؤشرات الظاهرة</DropdownMenuLabel>
                <div className="scrollbar-wraper max-h-[50svh] overflow-y-auto">
                    {widgets.map((widget) => (
                        <DropdownMenuCheckboxItem
                            key={widget.id}
                            checked={widget.visible}
                            onSelect={(event) => event.preventDefault()}
                            onCheckedChange={() => onToggle(widget.id)}
                        >
                            {getWidgetDefinition(widget.type)?.title ?? widget.type}
                        </DropdownMenuCheckboxItem>
                    ))}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={onReset}>
                    <RotateCcw className="h-4 w-4 text-fg-muted" />
                    إعادة الترتيب الافتراضي
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
