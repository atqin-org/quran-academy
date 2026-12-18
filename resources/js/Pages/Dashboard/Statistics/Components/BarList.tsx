interface BarListProps {
    items: { key: string | number; label: string; value: number }[];
    format?: (value: number) => string;
}

/** Horizontal bars with the name and the figure written above each one. */
export default function BarList({ items, format = String }: BarListProps) {
    const max = Math.max(...items.map((item) => item.value), 1);

    return (
        <ul className="flex flex-col gap-3">
            {items.map((item) => (
                <li key={item.key} className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-3 text-body-sm">
                        <span className="min-w-0 truncate text-fg-secondary" title={item.label}>
                            {item.label}
                        </span>
                        <span className="shrink-0 font-display font-bold">{format(item.value)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-progress-track">
                        <div
                            className="h-full rounded-full bg-progress-hifdh"
                            style={{ width: `${(Math.max(item.value, 0) / max) * 100}%` }}
                        />
                    </div>
                </li>
            ))}
        </ul>
    );
}
