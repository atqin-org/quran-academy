import { Statistics } from "@/types";
import WidgetEmpty from "../WidgetEmpty";

/** Ten tones that stay apart from each other in both themes. */
const TONES = [
    "hsl(var(--chart-1))",
    "hsl(var(--chart-3))",
    "hsl(var(--chart-4))",
    "hsl(var(--late))",
    "hsl(var(--chart-2))",
    "hsl(var(--chart-5))",
    "hsl(var(--chart-3) / 0.45)",
    "hsl(var(--late) / 0.45)",
    "hsl(var(--chart-4) / 0.45)",
    "hsl(var(--chart-2) / 0.4)",
];

export default function StudentsByClubCategoryWidget({ statistics }: { statistics: Statistics }) {
    const clubs = statistics.students.by_club_category;

    if (clubs.length === 0) {
        return <WidgetEmpty />;
    }

    const names = [...new Set(clubs.flatMap((club) => club.categories.map((category) => category.category_name)))];
    const tone = (name: string) => TONES[names.indexOf(name) % TONES.length];

    return (
        <div className="flex flex-col gap-4">
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-body-xs text-fg-secondary">
                {names.map((name) => (
                    <li key={name} className="flex items-center gap-1.5">
                        <span className="size-2 rounded-full" style={{ backgroundColor: tone(name) }} />
                        {name}
                    </li>
                ))}
            </ul>
            <ul className="flex flex-col gap-4">
                {clubs.map((club) => (
                    <li key={club.club_id} className="flex flex-col gap-1.5 text-body-sm">
                        <div className="flex items-baseline justify-between gap-3">
                            <span className="truncate text-fg-secondary">{club.club_name}</span>
                            <span className="font-display font-bold">
                                {club.categories.reduce((sum, category) => sum + category.count, 0)}
                            </span>
                        </div>
                        <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-progress-track">
                            {club.categories.map((category) => (
                                <div
                                    key={category.category_id}
                                    title={`${category.category_name}: ${category.count}`}
                                    style={{ flexGrow: category.count, backgroundColor: tone(category.category_name) }}
                                />
                            ))}
                        </div>
                        <ul className="flex flex-wrap gap-x-3 text-body-xs text-fg-muted">
                            {club.categories.map((category) => (
                                <li key={category.category_id} className="flex items-center gap-1">
                                    <span
                                        className="size-1.5 rounded-full"
                                        style={{ backgroundColor: tone(category.category_name) }}
                                    />
                                    <span className="sr-only">{category.category_name}</span>
                                    {category.count}
                                </li>
                            ))}
                        </ul>
                    </li>
                ))}
            </ul>
        </div>
    );
}
