import { Checkbox } from "@/Components/ui/checkbox";
import { cn } from "@/lib/utils";
import { type Student, studentName } from "./types";

interface StudentChecklistProps {
    students: Student[];
    selected: number[];
    onToggle: (id: number) => void;
    /** Block the last unselected student, so the group never ends up empty. */
    keepOne?: boolean;
}

export default function StudentChecklist({ students, selected, onToggle, keepOne = false }: StudentChecklistProps) {
    const selectedHere = students.filter((student) => selected.includes(student.id)).length;

    return (
        <ul className="scrollbar-wraper max-h-72 overflow-y-auto">
            {students.map((student) => {
                const checked = selected.includes(student.id);
                const locked = keepOne && !checked && selectedHere === students.length - 1;

                return (
                    <li key={student.id}>
                        <label
                            className={cn(
                                "flex min-h-11 items-center gap-3 rounded-md px-2 text-sm",
                                locked ? "cursor-not-allowed text-fg-subtle" : "cursor-pointer hover:bg-accent"
                            )}
                        >
                            <Checkbox checked={checked} disabled={locked} onCheckedChange={() => onToggle(student.id)} />
                            <span className="flex-1">{studentName(student)}</span>
                            {locked && <span className="text-body-xs">يبقى في الفوج</span>}
                        </label>
                    </li>
                );
            })}
        </ul>
    );
}
