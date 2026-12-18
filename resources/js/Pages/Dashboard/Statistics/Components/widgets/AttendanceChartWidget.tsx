import { ATTENDANCE, type AttendanceStatus } from "@/lib/domain";
import { Statistics } from "@/types";
import Donut from "../Donut";
import WidgetEmpty from "../WidgetEmpty";

export default function AttendanceChartWidget({ statistics }: { statistics: Statistics }) {
    const { attendance } = statistics;

    if (attendance.total === 0) {
        return <WidgetEmpty />;
    }

    return (
        <Donut
            slices={attendance.by_status.map((item) => ({
                key: item.status,
                label: item.label,
                value: item.count,
                color: ATTENDANCE[item.status as AttendanceStatus]?.color ?? "hsl(var(--chart-2))",
            }))}
        />
    );
}
