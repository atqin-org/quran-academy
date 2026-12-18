import { Cell, Pie, PieChart } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/Components/ui/chart";

interface DonutProps {
    slices: { key: string; label: string; value: number; color: string }[];
    format?: (value: number) => string;
}

/** Ring chart with its legend beside it: name, share and figure. */
export default function Donut({ slices, format = String }: DonutProps) {
    const total = slices.reduce((sum, slice) => sum + slice.value, 0);
    const config = Object.fromEntries(
        slices.map((slice) => [slice.label, { label: slice.label, color: slice.color }])
    );

    return (
        <div className="flex h-full items-center justify-center gap-5">
            <ChartContainer config={config} className="aspect-square h-40 shrink-0">
                <PieChart>
                    <Pie
                        data={slices}
                        nameKey="label"
                        dataKey="value"
                        innerRadius="66%"
                        outerRadius="100%"
                        startAngle={90}
                        endAngle={-270}
                        stroke="hsl(var(--card))"
                        strokeWidth={2}
                    >
                        {slices.map((slice) => (
                            <Cell key={slice.key} fill={slice.color} />
                        ))}
                    </Pie>
                    <ChartTooltip content={<ChartTooltipContent formatter={(value) => format(Number(value))} />} />
                </PieChart>
            </ChartContainer>
            <ul className="flex min-w-0 flex-col gap-3 text-body-sm">
                {slices.map((slice) => (
                    <li key={slice.key} className="flex flex-col">
                        <span className="flex items-center gap-2 text-fg-secondary">
                            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: slice.color }} />
                            {slice.label}
                        </span>
                        <span className="ps-[18px] font-display font-bold">
                            {format(slice.value)} · {total > 0 ? Math.round((slice.value / total) * 100) : 0}%
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
