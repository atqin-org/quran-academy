import {
    closestCenter,
    DndContext,
    DragEndEvent,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
} from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Statistics, Widget } from "@/types";
import { getWidgetDefinition } from "./WidgetRegistry";
import WidgetWrapper from "./WidgetWrapper";

interface WidgetGridProps {
    widgets: Widget[];
    statistics: Statistics;
    onLayoutChange: (widgets: Widget[]) => void;
    onToggleVisibility: (id: string) => void;
    isLoading: boolean;
}

export default function WidgetGrid({
    widgets,
    statistics,
    onLayoutChange,
    onToggleVisibility,
    isLoading,
}: WidgetGridProps) {
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const handleDragEnd = ({ active, over }: DragEndEvent) => {
        if (over && active.id !== over.id) {
            const from = widgets.findIndex((widget) => widget.id === active.id);
            const to = widgets.findIndex((widget) => widget.id === over.id);
            onLayoutChange(arrayMove(widgets, from, to));
        }
    };

    const visible = widgets.filter((widget) => widget.visible);

    return (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={visible.map((widget) => widget.id)} strategy={rectSortingStrategy}>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {visible.map((widget) => {
                        const definition = getWidgetDefinition(widget.type);
                        if (!definition) {
                            return null;
                        }
                        const WidgetComponent = definition.component;

                        return (
                            <WidgetWrapper
                                key={widget.id}
                                widget={widget}
                                title={definition.title}
                                icon={definition.icon}
                                accent={definition.accent}
                                onToggleVisibility={onToggleVisibility}
                                isLoading={isLoading}
                                menuItems={definition.getMenuItems?.(statistics)}
                            >
                                <WidgetComponent statistics={statistics} />
                            </WidgetWrapper>
                        );
                    })}
                </div>
            </SortableContext>
        </DndContext>
    );
}
