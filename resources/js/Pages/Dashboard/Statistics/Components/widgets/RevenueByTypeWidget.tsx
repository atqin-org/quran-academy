import { money } from "@/lib/domain";
import { Statistics } from "@/types";
import Donut from "../Donut";
import WidgetEmpty from "../WidgetEmpty";

export default function RevenueByTypeWidget({ statistics }: { statistics: Statistics }) {
    const types = statistics.financial.by_type;

    if (types.length === 0) {
        return <WidgetEmpty />;
    }

    return (
        <Donut
            format={money}
            slices={types.map((item, index) => ({
                key: item.label,
                label: item.label,
                value: Number(item.total),
                color: `hsl(var(--chart-${(index % 5) + 1}))`,
            }))}
        />
    );
}
