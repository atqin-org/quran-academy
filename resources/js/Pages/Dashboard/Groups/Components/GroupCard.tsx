import { ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { Checkbox } from "@/Components/ui/checkbox";
import { cn } from "@/lib/utils";
import StudentChecklist from "./StudentChecklist";
import type { Student } from "./types";

interface GroupCardProps {
    title: string;
    students: Student[];
    selected: number[];
    onSelectedChange: (selected: number[]) => void;
    /** At least one student must stay in the group. */
    keepOne?: boolean;
    capacity?: number | null;
    /** Extra line under the title, e.g. the capacity editor. */
    children?: ReactNode;
    onDelete?: () => void;
    emptyText: string;
    /** Students without a group sit in a dashed card. */
    dashed?: boolean;
}

export default function GroupCard({
    title,
    students,
    selected,
    onSelectedChange,
    keepOne = false,
    capacity = null,
    children,
    onDelete,
    emptyText,
    dashed = false,
}: GroupCardProps) {
    const ids = students.map((student) => student.id);
    const selectable = keepOne ? ids.length - 1 : ids.length;
    const selectedHere = ids.filter((id) => selected.includes(id)).length;
    const allSelected = selectable > 0 && selectedHere >= selectable;
    const overCapacity = capacity !== null && students.length > capacity;

    const toggle = (id: number) =>
        onSelectedChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);

    const toggleAll = () => {
        const others = selected.filter((id) => !ids.includes(id));
        onSelectedChange(allSelected ? others : [...others, ...ids.slice(0, selectable)]);
    };

    return (
        <section className={cn("flex flex-col gap-3 rounded-xl border p-4", dashed && "border-dashed bg-subtle")}>
            <div className="flex items-center justify-between gap-2">
                <h3 className="text-h5 font-bold">{title}</h3>
                <div className="flex items-center gap-1">
                    <Badge variant={overCapacity ? "warning" : dashed ? "outline" : "secondary"} dot={overCapacity}>
                        {capacity !== null ? (
                            <bdi dir="ltr">
                                {students.length} / {capacity}
                            </bdi>
                        ) : (
                            `${students.length} طالب`
                        )}
                    </Badge>
                    {onDelete && (
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-9 text-danger-fg hover:text-danger-fg"
                            disabled={students.length > 0}
                            onClick={onDelete}
                            aria-label={`حذف ${title}`}
                            title={students.length > 0 ? "لا يمكن حذف فوج يحتوي على طلاب" : "حذف الفوج"}
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    )}
                </div>
            </div>
            {children}
            {students.length === 0 ? (
                <p className="py-6 text-center text-body-sm text-fg-muted">{emptyText}</p>
            ) : (
                <div>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 border-b px-2 text-body-sm text-fg-muted has-[:disabled]:cursor-not-allowed">
                        <Checkbox
                            checked={allSelected ? true : selectedHere > 0 ? "indeterminate" : false}
                            disabled={selectable === 0}
                            onCheckedChange={toggleAll}
                        />
                        {keepOne ? "تحديد الكل (ما عدا طالبًا)" : "تحديد الكل"}
                    </label>
                    <StudentChecklist students={students} selected={selected} onToggle={toggle} keepOne={keepOne} />
                </div>
            )}
        </section>
    );
}
