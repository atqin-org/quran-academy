import { Badge } from "@/Components/ui/badge";
import type { Rating } from "@/Components/Repetitions/types";
import { ATTENDANCE, RATING, type AttendanceStatus } from "@/lib/domain";
import { cn } from "@/lib/utils";

/** Attendance status as icon and word. */
export function StatusTag({ status, className }: { status: AttendanceStatus; className?: string }) {
    const { icon: Icon, label, text } = ATTENDANCE[status];

    return (
        <Badge variant="secondary" className={cn(text, className)}>
            <Icon className="h-3 w-3" strokeWidth={2.5} aria-hidden />
            {label}
        </Badge>
    );
}

export function RatingTag({ rating, className }: { rating: Rating; className?: string }) {
    return (
        <Badge variant="secondary" className={cn(RATING[rating].text, className)}>
            {RATING[rating].label}
        </Badge>
    );
}
