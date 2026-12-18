import { Progress } from "@/Components/ui/progress";
import { ATTENDANCE } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { Statistics } from "@/types";
import Figure from "../Figure";

const STATUSES = ["present", "absent", "excused"] as const;

export default function AttendanceRateWidget({ statistics }: { statistics: Statistics }) {
    const { attendance } = statistics;

    return (
        <Figure value={`${attendance.rate}%`}>
            <Progress value={attendance.rate} aria-label="نسبة الحضور" />
            <dl className="grid grid-cols-3 gap-2">
                {STATUSES.map((status) => {
                    const { icon: Icon, short, text } = ATTENDANCE[status];
                    return (
                        <div key={status} className="flex flex-col gap-1 rounded-lg bg-subtle px-3 py-2">
                            <dt className="flex items-center gap-1.5 text-body-xs text-fg-muted">
                                <Icon className={cn("h-3.5 w-3.5", text)} aria-hidden />
                                {short}
                            </dt>
                            <dd className="font-display text-num-sm font-bold">{attendance[status]}</dd>
                        </div>
                    );
                })}
            </dl>
            <p className="text-body-xs text-fg-muted">إجمالي التسجيلات: {attendance.total}</p>
        </Figure>
    );
}
