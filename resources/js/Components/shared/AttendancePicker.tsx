import { ATTENDANCE, ATTENDANCE_STATUSES, type AttendanceStatus } from "@/lib/domain";
import { cn } from "@/lib/utils";

interface AttendancePickerProps {
    value: AttendanceStatus | null;
    /** Null when the chosen status is clicked again, which unpicks it. */
    onValueChange: (status: AttendanceStatus | null) => void;
    /** Names the group for screen readers, e.g. the student's name. */
    label: string;
    disabled?: boolean;
}

/** The five attendance statuses, one click each. A second click on the chosen one unpicks it. */
export default function AttendancePicker({ value, onValueChange, label, disabled }: AttendancePickerProps) {
    return (
        <div role="radiogroup" aria-label={label} className="flex gap-1.5">
            {ATTENDANCE_STATUSES.map((status) => {
                const { icon: Icon, label: name, short, text } = ATTENDANCE[status];
                const selected = status === value;

                return (
                    <button
                        key={status}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={name}
                        title={selected ? `${name} · اضغط مرة أخرى للإلغاء` : name}
                        disabled={disabled}
                        onClick={() => onValueChange(selected ? null : status)}
                        className={cn(
                            "flex h-14 min-w-0 flex-1 flex-col md:w-16 md:flex-none items-center justify-center gap-1 rounded-lg border text-body-xs font-medium transition-colors duration-instant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60",
                            selected
                                ? "border-primary bg-primary text-primary-foreground dark:border-border-strong dark:bg-subtle-strong dark:text-foreground"
                                : "bg-card text-fg-secondary hover:bg-accent"
                        )}
                    >
                        <Icon className={cn("h-4 w-4", !selected && text)} strokeWidth={2} aria-hidden />
                        {short}
                    </button>
                );
            })}
        </div>
    );
}
