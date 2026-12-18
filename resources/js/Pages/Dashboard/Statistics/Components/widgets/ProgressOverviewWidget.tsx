import { Statistics } from "@/types";

export default function ProgressOverviewWidget({ statistics }: { statistics: Statistics }) {
    const { progress } = statistics;
    const max = Math.max(...progress.distribution.map((item) => item.count), 1);

    return (
        <div className="flex h-full flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3 text-body-sm">
                <span className="text-fg-secondary">
                    متوسط التقدم{" "}
                    <span className="font-display text-num-sm font-bold text-foreground">
                        {progress.average_percentage}%
                    </span>
                </span>
                <span className="text-fg-muted">{progress.total_students} طالب</span>
            </div>
            <ul className="flex min-h-0 flex-1 gap-3">
                {progress.distribution.map((item) => (
                    <li key={item.range} className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
                        <div className="flex w-full flex-1 items-end">
                            <div
                                className="min-h-[3px] w-full rounded-t-md bg-progress-hifdh"
                                style={{ height: `${(item.count / max) * 100}%` }}
                            />
                        </div>
                        <span className="font-display text-body-md font-bold">{item.count}</span>
                        <bdi dir="ltr" className="whitespace-nowrap text-body-xs text-fg-muted">
                            {item.range}
                        </bdi>
                    </li>
                ))}
            </ul>
        </div>
    );
}
