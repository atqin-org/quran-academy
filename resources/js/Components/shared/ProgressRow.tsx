import { cn } from "@/lib/utils";

interface ProgressRowProps {
    label: string;
    value: number;
    total?: number;
    tone?: "hifdh" | "tikrar";
}

const BAR = { hifdh: "bg-progress-hifdh", tikrar: "bg-progress-tikrar" };

/** Label, count, bar (fills from the right) and percentage. */
export default function ProgressRow({ label, value, total = 60, tone = "hifdh" }: ProgressRowProps) {
    const percentage = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;

    return (
        <div className="flex items-center gap-3 text-body-sm">
            <span className="w-10 shrink-0 text-fg-secondary">{label}</span>
            <span dir="ltr" className="w-12 shrink-0 text-end text-fg-muted">
                {value} / {total}
            </span>
            <div
                className="h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-progress-track"
                role="progressbar"
                aria-label={label}
                aria-valuenow={percentage}
                aria-valuemin={0}
                aria-valuemax={100}
            >
                <div
                    className={cn("h-full rounded-full transition-[width] duration-slow", BAR[tone])}
                    style={{ width: `${percentage}%` }}
                />
            </div>
            <span className="w-10 shrink-0 text-end font-display font-bold">{percentage}%</span>
        </div>
    );
}
